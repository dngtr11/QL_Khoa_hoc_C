using baitaplon.Common;
using baitaplon.Dtos;
using baitaplon.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace baitaplon.Controllers;

[ApiController]
public class QuizController : ControllerBase
{
    private readonly QuizService _quizzes;
    public QuizController(QuizService quizzes) { _quizzes = quizzes; }

    [HttpPost("api/lessons/{lessonId:long}/quiz"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<QuizResponse>> CreateQuiz(long lessonId, [FromBody] QuizRequest request) =>
        ResponseData.Success(await _quizzes.CreateQuizAsync(lessonId, request));

    [HttpGet("api/lessons/{lessonId:long}/quiz")]
    public async Task<ResponseData<QuizResponse>> GetQuizByLessonId(long lessonId) =>
        ResponseData.Success(await _quizzes.GetQuizByLessonIdAsync(lessonId));

    [HttpPut("api/quizzes/{quizId:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<QuizResponse>> UpdateQuiz(long quizId, [FromBody] QuizRequest request) =>
        ResponseData.Success(await _quizzes.UpdateQuizAsync(quizId, request));

    [HttpGet("api/quizzes/{quizId:long}/delete-impact"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteQuizImpact(long quizId) =>
        ResponseData.Success(await _quizzes.GetQuizDeleteImpactAsync(quizId));

    [HttpDelete("api/quizzes/{quizId:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<object>> DeleteQuiz(long quizId, bool confirm = false)
    {
        await _quizzes.DeleteQuizAsync(quizId, confirm);
        return ResponseData.Success();
    }

    [HttpPost("api/quizzes/{quizId:long}/questions"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<QuestionResponse>> AddQuestion(long quizId, [FromBody] QuestionRequest request) =>
        ResponseData.Success(await _quizzes.AddQuestionAsync(quizId, request));

    [HttpPut("api/questions/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<QuestionResponse>> UpdateQuestion(long id, [FromBody] QuestionRequest request) =>
        ResponseData.Success(await _quizzes.UpdateQuestionAsync(id, request));

    [HttpGet("api/questions/{id:long}/delete-impact"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<DeleteImpactResponse>> DeleteQuestionImpact(long id) =>
        ResponseData.Success(await _quizzes.GetQuestionDeleteImpactAsync(id));

    [HttpDelete("api/questions/{id:long}"), Authorize(Roles = "INSTRUCTOR,ADMIN")]
    public async Task<ResponseData<object>> DeleteQuestion(long id, bool confirm = false)
    {
        await _quizzes.DeleteQuestionAsync(id, confirm);
        return ResponseData.Success();
    }
}

[ApiController]
public class QuizAttemptController : ControllerBase
{
    private readonly QuizAttemptService _attempts;
    public QuizAttemptController(QuizAttemptService attempts) { _attempts = attempts; }

    [HttpPost("api/quizzes/{quizId:long}/attempts"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<AttemptResponse>> StartAttempt(long quizId) =>
        ResponseData.Success(await _attempts.StartAttemptAsync(quizId));

    [HttpPost("api/attempts/{id:long}/submit"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<AttemptResponse>> SubmitAttempt(long id, [FromBody] SubmitAttemptRequest request) =>
        ResponseData.Success(await _attempts.SubmitAttemptAsync(id, request));

    [HttpGet("api/attempts/{id:long}")]
    public async Task<ResponseData<AttemptResponse>> GetAttempt(long id) =>
        ResponseData.Success(await _attempts.GetAttemptAsync(id));

    [HttpGet("api/quizzes/{quizId:long}/attempts/my"), Authorize(Roles = "STUDENT")]
    public async Task<ResponseData<List<AttemptSummaryResponse>>> GetMyAttempts(long quizId) =>
        ResponseData.Success(await _attempts.GetMyAttemptsAsync(quizId));
}
