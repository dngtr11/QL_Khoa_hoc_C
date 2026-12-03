namespace baitaplon.Common;

/// <summary>Same codes/messages as the Java ErrorCode enum: FE translates by Code.</summary>
public sealed record ErrorCode(string Code, string Message)
{
    public static readonly ErrorCode TOKEN_EXPIRED = new("01", "Token is expired");
    public static readonly ErrorCode UNAUTHORIZED = new("02", "Your access rights have expired, please re-authenticate");
    public static readonly ErrorCode INPUT_INVALID = new("03", "Input invalid");
    public static readonly ErrorCode ROLE_NOT_EXISTS = new("04", "Role does not exists");
    public static readonly ErrorCode ROLE_ALREADY_EXISTS = new("05", "Role already exists");
    public static readonly ErrorCode USERNAME_ALREADY_EXITS = new("06", "Username already exists");
    public static readonly ErrorCode DATA_NOT_EXITS = new("07", "Data does not exist");
    public static readonly ErrorCode INPUT_FILE_INVALID = new("08", "Sorry! Filename contains invalid path sequence");
    public static readonly ErrorCode FILE_NOT_FOUND = new("09", "No valid file found");
    public static readonly ErrorCode CATEGORY_NOT_FOUND = new("10", "CATEGORY NOT FOUND");
    public static readonly ErrorCode DATA_ALREADY_EXISTS = new("11", "Data already exists");
    public static readonly ErrorCode EXCEPTION = new("12", "Exception ");
    public static readonly ErrorCode COURSE_NOT_FOUND = new("13", "COURSE NOT FOUND");
    public static readonly ErrorCode COURSE_ACCESS_DENIED = new("14", "You do not have permission to modify this course");
    public static readonly ErrorCode INVALID_STATUS_TRANSITION = new("15", "Invalid course status transition");
    public static readonly ErrorCode SECTION_NOT_FOUND = new("16", "SECTION NOT FOUND");
    public static readonly ErrorCode LESSON_NOT_FOUND = new("17", "LESSON NOT FOUND");
    public static readonly ErrorCode FILE_UPLOAD_FAILED = new("18", "File upload failed");
    public static readonly ErrorCode ORDER_NOT_FOUND = new("19", "ORDER NOT FOUND");
    public static readonly ErrorCode COURSE_NOT_PUBLISHED = new("20", "Course is not published");
    public static readonly ErrorCode ALREADY_ENROLLED = new("21", "You are already enrolled in this course");
    public static readonly ErrorCode ORDER_ACCESS_DENIED = new("22", "You do not have permission to access this order");
    public static readonly ErrorCode INVALID_ORDER_STATUS = new("23", "Invalid order status for this operation");
    public static readonly ErrorCode NOT_ENROLLED = new("24", "You are not enrolled in this course");
    public static readonly ErrorCode QUIZ_ALREADY_EXISTS = new("25", "A quiz already exists for this lesson");
    public static readonly ErrorCode QUIZ_NOT_FOUND = new("26", "QUIZ NOT FOUND");
    public static readonly ErrorCode QUESTION_NOT_FOUND = new("27", "QUESTION NOT FOUND");
    public static readonly ErrorCode QUESTION_NO_CORRECT_ANSWER = new("28", "Question must have at least one correct answer");
    public static readonly ErrorCode MAX_ATTEMPTS_REACHED = new("29", "Maximum number of attempts reached for this quiz");
    public static readonly ErrorCode ATTEMPT_NOT_FOUND = new("30", "ATTEMPT NOT FOUND");
    public static readonly ErrorCode ATTEMPT_ALREADY_SUBMITTED = new("31", "This attempt has already been submitted");
    public static readonly ErrorCode ATTEMPT_ACCESS_DENIED = new("32", "You do not have permission to access this attempt");
    public static readonly ErrorCode ALREADY_REVIEWED = new("33", "You have already reviewed this course");
    public static readonly ErrorCode REVIEW_NOT_FOUND = new("34", "REVIEW NOT FOUND");
    public static readonly ErrorCode REVIEW_ACCESS_DENIED = new("35", "You do not have permission to modify this review");
    public static readonly ErrorCode INVALID_CURRENT_PASSWORD = new("36", "Current password is incorrect");
    public static readonly ErrorCode USER_NOT_FOUND = new("37", "USER NOT FOUND");
    public static readonly ErrorCode CANNOT_DELETE_SELF = new("38", "You cannot delete your own account");
    public static readonly ErrorCode CANNOT_DELETE_LAST_ADMIN = new("39", "Cannot delete the last remaining admin");
    public static readonly ErrorCode WITHDRAWAL_NOT_FOUND = new("40", "WITHDRAWAL REQUEST NOT FOUND");
    public static readonly ErrorCode INSUFFICIENT_BALANCE = new("41", "Insufficient wallet balance for this withdrawal");
    public static readonly ErrorCode INVALID_WITHDRAWAL_ACTION = new("42", "Invalid withdrawal action, must be APPROVE or REJECT");
    public static readonly ErrorCode INVALID_WITHDRAWAL_STATUS = new("43", "This withdrawal request has already been processed");
    public static readonly ErrorCode WITHDRAWAL_REASON_REQUIRED = new("44", "A reason is required when rejecting a withdrawal request");
    public static readonly ErrorCode RELATED_DATA_EXISTS = new("45", "This item has related data; confirm to delete it together with all related data");
    public static readonly ErrorCode INVALID_RESET_TOKEN = new("46", "This password reset link is invalid or has expired");
    public static readonly ErrorCode EMAIL_ALREADY_EXISTS = new("47", "Email already exists");
}
