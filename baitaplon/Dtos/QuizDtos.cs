using System.ComponentModel.DataAnnotations;

namespace baitaplon.Dtos;

public class QuizRequest
{
    [Required(ErrorMessage = "title is mandatory")] public string Title { get; set; }
    public int? PassScore { get; set; }
    public int? TimeLimitMinutes { get; set; }
    public int? MaxAttempts { get; set; }
}

public class AnswerRequest
{
    [Required(ErrorMessage = "content is mandatory")] public string Content { get; set; }
    [Required(ErrorMessage = "isCorrect is mandatory")] public bool? IsCorrect { get; set; }
}

public class QuestionRequest
{
    [Required(ErrorMessage = "content is mandatory")] public string Content { get; set; }
    /// <summary>SINGLE_CHOICE | MULTIPLE_CHOICE | TRUE_FALSE | SHORT_ANSWER</summary>
    [Required(ErrorMessage = "type is mandatory")] public string Type { get; set; }
    public int? OrderIndex { get; set; }
    public int? Points { get; set; }
    [Required(ErrorMessage = "answers is mandatory")]
    [MinLength(1, ErrorMessage = "answers is mandatory")]
    public List<AnswerRequest> Answers { get; set; }
}

public class AnswerResponse
{
    public long Id { get; set; }
    public string Content { get; set; }
    public bool? IsCorrect { get; set; }
}

public class QuestionResponse
{
    public long Id { get; set; }
    public long QuizId { get; set; }
    public string Content { get; set; }
    public string Type { get; set; }
    public int? OrderIndex { get; set; }
    public int? Points { get; set; }
    public List<AnswerResponse> Answers { get; set; }
}

public class QuizResponse
{
    public long Id { get; set; }
    public long LessonId { get; set; }
    public string Title { get; set; }
    public int? PassScore { get; set; }
    public int? TimeLimitMinutes { get; set; }
    public int? MaxAttempts { get; set; }
    public List<QuestionResponse> Questions { get; set; }
}

public class AnswerSubmission
{
    public long? QuestionId { get; set; }
    public List<long> SelectedAnswerIds { get; set; }
    public string TextAnswer { get; set; }
}

public class SubmitAttemptRequest
{
    public List<AnswerSubmission> Answers { get; set; }
}

public class AttemptQuestionResponse
{
    public long Id { get; set; }
    public string Content { get; set; }
    public string Type { get; set; }
    public int? OrderIndex { get; set; }
    public int? Points { get; set; }
    public List<AnswerResponse> Answers { get; set; }
    public List<long> SelectedAnswerIds { get; set; }
    public string TextAnswer { get; set; }
    public bool? Correct { get; set; }
}

public class AttemptResponse
{
    public long Id { get; set; }
    public long QuizId { get; set; }
    public string QuizTitle { get; set; }
    public string Status { get; set; }
    public int? Score { get; set; }
    public int? PassScore { get; set; }
    public int? TimeLimitMinutes { get; set; }
    public bool? Passed { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
    public List<AttemptQuestionResponse> Questions { get; set; }
}

public class AttemptSummaryResponse
{
    public long Id { get; set; }
    public string Status { get; set; }
    public int? Score { get; set; }
    public bool? Passed { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? SubmittedAt { get; set; }
}
