using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class QuizService : ContentServiceBase
{
    private const string ShortAnswer = "SHORT_ANSWER";

    private readonly CourseOwnershipChecker _ownership;
    private readonly SoftDeleteCascader _cascader;

    public QuizService(AppDbContext db, ICurrentUser user, CourseOwnershipChecker ownership, SoftDeleteCascader cascader)
        : base(db, user)
    {
        _ownership = ownership;
        _cascader = cascader;
    }

    public Task<QuizResponse> CreateQuizAsync(long lessonId, QuizRequest r) => _db.RunAsync(async () =>
    {
        var lesson = await GetLessonOrThrow(lessonId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForLesson(lesson));

        if (await _db.Quizzes.AnyAsync(q => q.LessonId == lessonId)) throw new BusinessException(ErrorCode.QUIZ_ALREADY_EXISTS);

        var quiz = new QuizEntity
        {
            LessonId = lessonId,
            Title = r.Title,
            PassScore = r.PassScore,
            TimeLimitMinutes = r.TimeLimitMinutes,
            MaxAttempts = r.MaxAttempts,
        };
        _db.Quizzes.Add(quiz);
        await _db.SaveChangesAsync();
        return ToQuizResponse(quiz, new List<QuestionResponse>());
    });

    public async Task<QuizResponse> GetQuizByLessonIdAsync(long lessonId)
    {
        var lesson = await GetLessonOrThrow(lessonId);
        var course = await GetCourseForLesson(lesson);

        var isOwnerOrAdmin = _ownership.IsOwnerOrAdmin(course);
        var canView = lesson.IsPreview == true || isOwnerOrAdmin || await IsActivelyEnrolled(course.Id);
        if (!canView) throw new BusinessException(ErrorCode.NOT_ENROLLED);

        var quiz = await _db.Quizzes.Where(q => q.LessonId == lessonId).OrderBy(q => q.Id).FirstOrDefaultAsync()
                   ?? throw new BusinessException(ErrorCode.QUIZ_NOT_FOUND);
        var questions = await _db.QuizQuestions.Where(q => q.QuizId == quiz.Id).OrderBy(q => q.OrderIndex).ThenBy(q => q.Id).ToListAsync();
        return ToQuizResponse(quiz, await ToQuestionResponses(questions, isOwnerOrAdmin));
    }

    public Task<QuizResponse> UpdateQuizAsync(long quizId, QuizRequest r) => _db.RunAsync(async () =>
    {
        var quiz = await GetQuizOrThrow(quizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));

        quiz.Title = r.Title;
        quiz.PassScore = r.PassScore;
        quiz.TimeLimitMinutes = r.TimeLimitMinutes;
        quiz.MaxAttempts = r.MaxAttempts;
        await _db.SaveChangesAsync();

        var questions = await _db.QuizQuestions.Where(q => q.QuizId == quizId).OrderBy(q => q.OrderIndex).ThenBy(q => q.Id).ToListAsync();
        return ToQuizResponse(quiz, await ToQuestionResponses(questions, true));
    });

    public async Task<DeleteImpactResponse> GetQuizDeleteImpactAsync(long quizId)
    {
        var quiz = await GetQuizOrThrow(quizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));
        return _cascader.ToImpact(await _cascader.PlanForQuizAsync(quiz));
    }

    public Task DeleteQuizAsync(long quizId, bool confirmed) => _db.RunAsync(async () =>
    {
        var quiz = await GetQuizOrThrow(quizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));
        var plan = await _cascader.PlanForQuizAsync(quiz);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
    });

    public Task<QuestionResponse> AddQuestionAsync(long quizId, QuestionRequest r) => _db.RunAsync(async () =>
    {
        var quiz = await GetQuizOrThrow(quizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));
        ValidateHasCorrectAnswer(r.Answers);

        var question = new QuizQuestionEntity
        {
            QuizId = quizId,
            Content = r.Content,
            Type = r.Type,
            OrderIndex = r.OrderIndex,
            Points = r.Points,
        };
        _db.QuizQuestions.Add(question);
        await _db.SaveChangesAsync();

        await SaveAnswers(question.Id, r.Answers);
        return (await ToQuestionResponses(new List<QuizQuestionEntity> { question }, true))[0];
    });

    public Task<QuestionResponse> UpdateQuestionAsync(long questionId, QuestionRequest r) => _db.RunAsync(async () =>
    {
        var question = await GetQuestionOrThrow(questionId);
        var quiz = await GetQuizOrThrow(question.QuizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));
        ValidateHasCorrectAnswer(r.Answers);

        question.Content = r.Content;
        question.Type = r.Type;
        question.OrderIndex = r.OrderIndex;
        question.Points = r.Points;

        // replace the answers (soft-deleted via Remove)
        _db.QuizAnswers.RemoveRange(await _db.QuizAnswers.Where(a => a.QuestionId == questionId).ToListAsync());
        await _db.SaveChangesAsync();
        await SaveAnswers(question.Id, r.Answers);

        return (await ToQuestionResponses(new List<QuizQuestionEntity> { question }, true))[0];
    });

    public async Task<DeleteImpactResponse> GetQuestionDeleteImpactAsync(long questionId)
    {
        var question = await GetQuestionOrThrow(questionId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(await GetQuizOrThrow(question.QuizId)));
        return _cascader.ToImpact(await _cascader.PlanForQuestionAsync(question));
    }

    public Task DeleteQuestionAsync(long questionId, bool confirmed) => _db.RunAsync(async () =>
    {
        var question = await GetQuestionOrThrow(questionId);
        var quiz = await GetQuizOrThrow(question.QuizId);
        _ownership.AssertOwnershipOrAdmin(await GetCourseForQuiz(quiz));
        var plan = await _cascader.PlanForQuestionAsync(question);
        _cascader.AssertConfirmed(plan, confirmed);
        await _cascader.ExecuteAsync(plan);
    });

    private async Task SaveAnswers(long questionId, List<AnswerRequest> answers)
    {
        foreach (var a in answers)
            _db.QuizAnswers.Add(new QuizAnswerEntity { QuestionId = questionId, Content = a.Content, IsCorrect = a.IsCorrect == true });
        await _db.SaveChangesAsync();
    }

    private static void ValidateHasCorrectAnswer(List<AnswerRequest> answers)
    {
        if (!answers.Any(a => a.IsCorrect == true)) throw new BusinessException(ErrorCode.QUESTION_NO_CORRECT_ANSWER);
    }

    private static QuizResponse ToQuizResponse(QuizEntity q, List<QuestionResponse> questions) => new()
    {
        Id = q.Id,
        LessonId = q.LessonId,
        Title = q.Title,
        PassScore = q.PassScore,
        TimeLimitMinutes = q.TimeLimitMinutes,
        MaxAttempts = q.MaxAttempts,
        Questions = questions,
    };

    private async Task<List<QuestionResponse>> ToQuestionResponses(List<QuizQuestionEntity> questions, bool revealAnswers)
    {
        var ids = questions.Select(q => q.Id).ToList();
        var answers = (await _db.QuizAnswers.Where(a => ids.Contains(a.QuestionId)).OrderBy(a => a.Id).ToListAsync())
            .ToLookup(a => a.QuestionId);

        return questions.Select(q => new QuestionResponse
        {
            Id = q.Id,
            QuizId = q.QuizId,
            Content = q.Content,
            Type = q.Type,
            OrderIndex = q.OrderIndex,
            Points = q.Points,
            // SHORT_ANSWER "answers" are the accepted texts themselves: never leak them before reveal.
            Answers = !revealAnswers && q.Type == ShortAnswer
                ? new List<AnswerResponse>()
                : answers[q.Id].Select(a => new AnswerResponse
                {
                    Id = a.Id,
                    Content = a.Content,
                    IsCorrect = revealAnswers ? a.IsCorrect : null,
                }).ToList(),
        }).ToList();
    }

    private async Task<CourseEntity> GetCourseForQuiz(QuizEntity quiz) =>
        await GetCourseForLesson(await GetLessonOrThrow(quiz.LessonId));

    private async Task<QuizQuestionEntity> GetQuestionOrThrow(long id) =>
        await _db.QuizQuestions.FirstOrDefaultAsync(q => q.Id == id) ?? throw new BusinessException(ErrorCode.QUESTION_NOT_FOUND);
}
