using System.Text.RegularExpressions;
using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class QuizAttemptService : ContentServiceBase
{
    private const string InProgress = "IN_PROGRESS";
    private const string Graded = "GRADED";

    private readonly CourseOwnershipChecker _ownership;
    private readonly ProgressService _progress;

    public QuizAttemptService(AppDbContext db, ICurrentUser user, CourseOwnershipChecker ownership, ProgressService progress)
        : base(db, user)
    {
        _ownership = ownership;
        _progress = progress;
    }

    public Task<AttemptResponse> StartAttemptAsync(long quizId) => _db.RunAsync(async () =>
    {
        var quiz = await GetQuizOrThrow(quizId);
        var lesson = await GetLessonOrThrow(quiz.LessonId);
        var course = await GetCourseForLesson(lesson);

        var allowed = lesson.IsPreview == true || _ownership.IsOwnerOrAdmin(course) || await IsActivelyEnrolled(course.Id);
        if (!allowed) throw new BusinessException(ErrorCode.NOT_ENROLLED);

        var studentId = _user.UserId;
        var existing = await _db.QuizAttempts.CountAsync(a => a.StudentId == studentId && a.QuizId == quizId);
        if (quiz.MaxAttempts != null && existing >= quiz.MaxAttempts) throw new BusinessException(ErrorCode.MAX_ATTEMPTS_REACHED);

        var attempt = new QuizAttemptEntity { QuizId = quizId, StudentId = studentId, Status = InProgress, StartedAt = DateTime.Now };
        _db.QuizAttempts.Add(attempt);
        await _db.SaveChangesAsync();
        return await ToAttemptResponse(attempt, quiz, new List<QuizAttemptDetailEntity>());
    });

    public Task<AttemptResponse> SubmitAttemptAsync(long attemptId, SubmitAttemptRequest request) => _db.RunAsync(async () =>
    {
        var attempt = await GetAttemptOrThrow(attemptId);
        AssertAttemptOwner(attempt);
        if (attempt.Status != InProgress) throw new BusinessException(ErrorCode.ATTEMPT_ALREADY_SUBMITTED);

        var quiz = await GetQuizOrThrow(attempt.QuizId);
        var questions = await _db.QuizQuestions.Where(q => q.QuizId == quiz.Id).OrderBy(q => q.OrderIndex).ThenBy(q => q.Id).ToListAsync();
        var qIds = questions.Select(q => q.Id).ToList();
        var answersByQuestion = (await _db.QuizAnswers.Where(a => qIds.Contains(a.QuestionId)).ToListAsync()).ToLookup(a => a.QuestionId);

        var selectedByQuestion = new Dictionary<long, List<long>>();
        var textByQuestion = new Dictionary<long, string>();
        if (request.Answers != null)
        {
            foreach (var s in request.Answers)
            {
                if (s.QuestionId == null) continue;
                selectedByQuestion[s.QuestionId.Value] = s.SelectedAnswerIds ?? new List<long>();
                textByQuestion[s.QuestionId.Value] = s.TextAnswer;
            }
        }

        var earned = 0;
        var total = 0;
        var details = new List<QuizAttemptDetailEntity>();

        foreach (var question in questions)
        {
            var points = question.Points ?? 1;
            total += points;
            var answers = answersByQuestion[question.Id].ToList();

            if (question.Type == "SHORT_ANSWER")
            {
                textByQuestion.TryGetValue(question.Id, out var raw);
                var trimmed = raw?.Trim() ?? "";
                var normalized = NormalizeText(trimmed);
                var correctText = normalized.Length > 0
                    && answers.Any(a => a.IsCorrect && normalized == NormalizeText(a.Content));
                if (correctText) earned += points;

                if (trimmed.Length > 0)
                    details.Add(new QuizAttemptDetailEntity
                    {
                        AttemptId = attempt.Id,
                        QuestionId = question.Id,
                        SelectedAnswerId = null,
                        TextAnswer = trimmed,
                        IsCorrect = correctText,
                    });
                continue;
            }

            var correctIds = answers.Where(a => a.IsCorrect).Select(a => a.Id).ToHashSet();
            var selected = selectedByQuestion.GetValueOrDefault(question.Id) ?? new List<long>();
            var selectedSet = selected.ToHashSet();

            bool correct;
            if (selectedSet.Count == 0) correct = false;
            else if (question.Type == "SINGLE_CHOICE" || question.Type == "TRUE_FALSE")
                correct = selectedSet.Count == 1 && correctIds.SetEquals(selectedSet);
            else correct = correctIds.SetEquals(selectedSet);

            if (correct) earned += points;

            foreach (var id in selectedSet)
                details.Add(new QuizAttemptDetailEntity
                {
                    AttemptId = attempt.Id,
                    QuestionId = question.Id,
                    SelectedAnswerId = id,
                    IsCorrect = correct,
                });
        }

        if (details.Count > 0) _db.QuizAttemptDetails.AddRange(details);

        var score = total > 0 ? (int)Math.Round(100.0 * earned / total, MidpointRounding.AwayFromZero) : 0;
        var passScore = quiz.PassScore ?? 0;
        var passed = score >= passScore;

        attempt.Score = score;
        attempt.Status = Graded;
        attempt.SubmittedAt = DateTime.Now;
        await _db.SaveChangesAsync();

        if (passed) await _progress.MarkLessonCompletedForCurrentUserAsync(quiz.LessonId);

        var saved = await _db.QuizAttemptDetails.Where(d => d.AttemptId == attempt.Id).OrderBy(d => d.Id).ToListAsync();
        return await ToAttemptResponse(attempt, quiz, saved);
    });

    public async Task<AttemptResponse> GetAttemptAsync(long attemptId)
    {
        var attempt = await GetAttemptOrThrow(attemptId);
        var quiz = await GetQuizOrThrow(attempt.QuizId);
        var course = await GetCourseForLesson(await GetLessonOrThrow(quiz.LessonId));

        var uid = _user.UserId;
        var isAttemptOwner = uid != null && uid == attempt.StudentId;
        if (!isAttemptOwner && !_ownership.IsOwnerOrAdmin(course)) throw new BusinessException(ErrorCode.ATTEMPT_ACCESS_DENIED);

        var details = await _db.QuizAttemptDetails.Where(d => d.AttemptId == attempt.Id).OrderBy(d => d.Id).ToListAsync();
        return await ToAttemptResponse(attempt, quiz, details);
    }

    public async Task<List<AttemptSummaryResponse>> GetMyAttemptsAsync(long quizId)
    {
        var quiz = await GetQuizOrThrow(quizId);
        var studentId = _user.UserId;
        var attempts = await _db.QuizAttempts.Where(a => a.StudentId == studentId && a.QuizId == quizId)
            .OrderByDescending(a => a.StartedAt).ToListAsync();
        var passScore = quiz.PassScore ?? 0;

        return attempts.Select(a => new AttemptSummaryResponse
        {
            Id = a.Id,
            Status = a.Status,
            Score = a.Score,
            Passed = a.Status == Graded ? a.Score != null && a.Score >= passScore : null,
            StartedAt = a.StartedAt,
            SubmittedAt = a.SubmittedAt,
        }).ToList();
    }

    private async Task<AttemptResponse> ToAttemptResponse(QuizAttemptEntity attempt, QuizEntity quiz, List<QuizAttemptDetailEntity> details)
    {
        var graded = attempt.Status == Graded;
        var questions = await _db.QuizQuestions.Where(q => q.QuizId == quiz.Id).OrderBy(q => q.OrderIndex).ThenBy(q => q.Id).ToListAsync();
        var qIds = questions.Select(q => q.Id).ToList();
        var answers = (await _db.QuizAnswers.Where(a => qIds.Contains(a.QuestionId)).OrderBy(a => a.Id).ToListAsync()).ToLookup(a => a.QuestionId);
        var detailsByQuestion = details.ToLookup(d => d.QuestionId);

        bool? passed = null;
        if (graded) passed = attempt.Score != null && attempt.Score >= (quiz.PassScore ?? 0);

        return new AttemptResponse
        {
            Id = attempt.Id,
            QuizId = quiz.Id,
            QuizTitle = quiz.Title,
            Status = attempt.Status,
            Score = attempt.Score,
            PassScore = quiz.PassScore,
            TimeLimitMinutes = quiz.TimeLimitMinutes,
            Passed = passed,
            StartedAt = attempt.StartedAt,
            SubmittedAt = attempt.SubmittedAt,
            Questions = questions.Select(q =>
            {
                var qd = detailsByQuestion[q.Id].ToList();
                return new AttemptQuestionResponse
                {
                    Id = q.Id,
                    Content = q.Content,
                    Type = q.Type,
                    OrderIndex = q.OrderIndex,
                    Points = q.Points,
                    // accepted texts ARE the answer key for SHORT_ANSWER: hidden until graded
                    Answers = !graded && q.Type == "SHORT_ANSWER"
                        ? new List<AnswerResponse>()
                        : answers[q.Id].Select(a => new AnswerResponse
                        {
                            Id = a.Id,
                            Content = a.Content,
                            IsCorrect = graded ? a.IsCorrect : null,
                        }).ToList(),
                    SelectedAnswerIds = qd.Where(d => d.SelectedAnswerId != null).Select(d => d.SelectedAnswerId.Value).ToList(),
                    TextAnswer = qd.Select(d => d.TextAnswer).FirstOrDefault(t => t != null),
                    Correct = graded ? qd.Count > 0 && qd[0].IsCorrect == true : null,
                };
            }).ToList(),
        };
    }

    private static string NormalizeText(string value) =>
        value == null ? "" : Regex.Replace(value.Trim().ToLowerInvariant(), @"\s+", " ");

    private void AssertAttemptOwner(QuizAttemptEntity attempt)
    {
        var uid = _user.UserId;
        if (uid == null || uid != attempt.StudentId) throw new BusinessException(ErrorCode.ATTEMPT_ACCESS_DENIED);
    }

    private async Task<QuizAttemptEntity> GetAttemptOrThrow(long id) =>
        await _db.QuizAttempts.FirstOrDefaultAsync(a => a.Id == id) ?? throw new BusinessException(ErrorCode.ATTEMPT_NOT_FOUND);
}
