IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Categories] (
        [Id] bigint NOT NULL IDENTITY,
        [Name] nvarchar(max) NULL,
        [Slug] nvarchar(256) NULL,
        [Description] nvarchar(max) NULL,
        [ParentId] bigint NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Categories] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Categories_Categories_ParentId] FOREIGN KEY ([ParentId]) REFERENCES [Categories] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Roles] (
        [Id] nvarchar(450) NOT NULL,
        [RoleName] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Roles] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Users] (
        [Id] nvarchar(450) NOT NULL,
        [Username] nvarchar(256) NULL,
        [Email] nvarchar(256) NULL,
        [Password] nvarchar(max) NULL,
        [FullName] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Users] PRIMARY KEY ([Id])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Courses] (
        [Id] bigint NOT NULL IDENTITY,
        [Title] nvarchar(max) NULL,
        [Slug] nvarchar(256) NULL,
        [ShortDescription] nvarchar(max) NULL,
        [Description] nvarchar(4000) NULL,
        [ThumbnailUrl] nvarchar(max) NULL,
        [Price] decimal(18,2) NOT NULL,
        [DiscountPrice] decimal(18,2) NULL,
        [Level] nvarchar(max) NULL,
        [Status] nvarchar(max) NULL,
        [RejectionReason] nvarchar(1000) NULL,
        [CategoryId] bigint NOT NULL,
        [InstructorId] nvarchar(450) NULL,
        [TotalDurationMinutes] int NULL,
        [RatingAvg] float NULL,
        [TotalReviews] int NULL,
        [TotalStudents] int NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Courses] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Courses_Categories_CategoryId] FOREIGN KEY ([CategoryId]) REFERENCES [Categories] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Courses_Users_InstructorId] FOREIGN KEY ([InstructorId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [InstructorWallets] (
        [Id] bigint NOT NULL IDENTITY,
        [InstructorId] nvarchar(450) NULL,
        [Balance] decimal(18,2) NOT NULL,
        [FrozenBalance] decimal(18,2) NOT NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_InstructorWallets] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_InstructorWallets_Users_InstructorId] FOREIGN KEY ([InstructorId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Orders] (
        [Id] bigint NOT NULL IDENTITY,
        [OrderCode] nvarchar(64) NULL,
        [StudentId] nvarchar(450) NULL,
        [TotalAmount] decimal(18,2) NOT NULL,
        [DiscountAmount] decimal(18,2) NULL,
        [FinalAmount] decimal(18,2) NOT NULL,
        [Status] nvarchar(max) NULL,
        [PaymentMethod] nvarchar(max) NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Orders] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Orders_Users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [PasswordResetTokens] (
        [Id] bigint NOT NULL IDENTITY,
        [UserId] nvarchar(450) NULL,
        [Token] nvarchar(128) NULL,
        [ExpiresAt] datetime2 NOT NULL,
        [Used] bit NOT NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_PasswordResetTokens] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_PasswordResetTokens_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [UserRoles] (
        [Id] nvarchar(450) NOT NULL,
        [UserId] nvarchar(450) NULL,
        [RoleId] nvarchar(450) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_UserRoles] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_UserRoles_Roles_RoleId] FOREIGN KEY ([RoleId]) REFERENCES [Roles] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_UserRoles_Users_UserId] FOREIGN KEY ([UserId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [WithdrawalRequests] (
        [Id] bigint NOT NULL IDENTITY,
        [InstructorId] nvarchar(450) NULL,
        [Amount] decimal(18,2) NOT NULL,
        [BankName] nvarchar(max) NULL,
        [BankAccountNumber] nvarchar(max) NULL,
        [BankAccountHolder] nvarchar(max) NULL,
        [Status] nvarchar(max) NULL,
        [Reason] nvarchar(1000) NULL,
        [ProcessedBy] nvarchar(max) NULL,
        [ProcessedAt] datetime2 NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_WithdrawalRequests] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_WithdrawalRequests_Users_InstructorId] FOREIGN KEY ([InstructorId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Enrollments] (
        [Id] bigint NOT NULL IDENTITY,
        [StudentId] nvarchar(450) NULL,
        [CourseId] bigint NOT NULL,
        [EnrolledAt] datetime2 NOT NULL,
        [Status] nvarchar(max) NULL,
        [ProgressPercent] int NULL,
        [CompletedAt] datetime2 NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Enrollments] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Enrollments_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Enrollments_Users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Reviews] (
        [Id] bigint NOT NULL IDENTITY,
        [StudentId] nvarchar(450) NULL,
        [CourseId] bigint NOT NULL,
        [Rating] int NOT NULL,
        [Comment] nvarchar(2000) NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Reviews] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Reviews_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Reviews_Users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Sections] (
        [Id] bigint NOT NULL IDENTITY,
        [CourseId] bigint NOT NULL,
        [Title] nvarchar(max) NULL,
        [OrderIndex] int NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Sections] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Sections_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [OrderItems] (
        [Id] bigint NOT NULL IDENTITY,
        [OrderId] bigint NOT NULL,
        [CourseId] bigint NOT NULL,
        [Price] decimal(18,2) NOT NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_OrderItems] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_OrderItems_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_OrderItems_Orders_OrderId] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [PaymentTransactions] (
        [Id] bigint NOT NULL IDENTITY,
        [OrderId] bigint NOT NULL,
        [Provider] nvarchar(max) NULL,
        [TransactionCode] nvarchar(128) NULL,
        [Amount] decimal(18,2) NOT NULL,
        [Status] nvarchar(max) NULL,
        [PaidAt] datetime2 NULL,
        [RawResponse] nvarchar(2000) NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_PaymentTransactions] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_PaymentTransactions_Orders_OrderId] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Lessons] (
        [Id] bigint NOT NULL IDENTITY,
        [SectionId] bigint NOT NULL,
        [Title] nvarchar(max) NULL,
        [Type] nvarchar(max) NULL,
        [ContentUrl] nvarchar(max) NULL,
        [DurationSeconds] int NULL,
        [OrderIndex] int NULL,
        [IsPreview] bit NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Lessons] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Lessons_Sections_SectionId] FOREIGN KEY ([SectionId]) REFERENCES [Sections] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Earnings] (
        [Id] bigint NOT NULL IDENTITY,
        [OrderId] bigint NOT NULL,
        [OrderItemId] bigint NULL,
        [CourseId] bigint NULL,
        [InstructorId] nvarchar(450) NULL,
        [Amount] decimal(18,2) NOT NULL,
        [CommissionRate] decimal(9,4) NOT NULL,
        [Status] nvarchar(max) NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Earnings] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Earnings_Courses_CourseId] FOREIGN KEY ([CourseId]) REFERENCES [Courses] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Earnings_OrderItems_OrderItemId] FOREIGN KEY ([OrderItemId]) REFERENCES [OrderItems] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Earnings_Orders_OrderId] FOREIGN KEY ([OrderId]) REFERENCES [Orders] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Earnings_Users_InstructorId] FOREIGN KEY ([InstructorId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [LessonProgresses] (
        [Id] bigint NOT NULL IDENTITY,
        [StudentId] nvarchar(450) NULL,
        [LessonId] bigint NOT NULL,
        [Status] nvarchar(max) NULL,
        [WatchedSeconds] int NULL,
        [CompletedAt] datetime2 NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_LessonProgresses] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_LessonProgresses_Lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [Lessons] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_LessonProgresses_Users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [Quizzes] (
        [Id] bigint NOT NULL IDENTITY,
        [LessonId] bigint NOT NULL,
        [Title] nvarchar(max) NULL,
        [PassScore] int NULL,
        [TimeLimitMinutes] int NULL,
        [MaxAttempts] int NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_Quizzes] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_Quizzes_Lessons_LessonId] FOREIGN KEY ([LessonId]) REFERENCES [Lessons] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [QuizAttempts] (
        [Id] bigint NOT NULL IDENTITY,
        [QuizId] bigint NOT NULL,
        [StudentId] nvarchar(450) NULL,
        [Score] int NULL,
        [Status] nvarchar(max) NULL,
        [StartedAt] datetime2 NOT NULL,
        [SubmittedAt] datetime2 NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_QuizAttempts] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_QuizAttempts_Quizzes_QuizId] FOREIGN KEY ([QuizId]) REFERENCES [Quizzes] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_QuizAttempts_Users_StudentId] FOREIGN KEY ([StudentId]) REFERENCES [Users] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [QuizQuestions] (
        [Id] bigint NOT NULL IDENTITY,
        [QuizId] bigint NOT NULL,
        [Content] nvarchar(2000) NULL,
        [Type] nvarchar(max) NULL,
        [OrderIndex] int NULL,
        [Points] int NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_QuizQuestions] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_QuizQuestions_Quizzes_QuizId] FOREIGN KEY ([QuizId]) REFERENCES [Quizzes] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [QuizAnswers] (
        [Id] bigint NOT NULL IDENTITY,
        [QuestionId] bigint NOT NULL,
        [Content] nvarchar(max) NULL,
        [IsCorrect] bit NOT NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_QuizAnswers] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_QuizAnswers_QuizQuestions_QuestionId] FOREIGN KEY ([QuestionId]) REFERENCES [QuizQuestions] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE TABLE [QuizAttemptDetails] (
        [Id] bigint NOT NULL IDENTITY,
        [AttemptId] bigint NOT NULL,
        [QuestionId] bigint NOT NULL,
        [SelectedAnswerId] bigint NULL,
        [TextAnswer] nvarchar(max) NULL,
        [IsCorrect] bit NULL,
        [CreateDate] datetime2 NULL,
        [ModifiedDate] datetime2 NULL,
        [CreateBy] nvarchar(max) NULL,
        [ModifiedBy] nvarchar(max) NULL,
        [Deleted] bit NOT NULL,
        [DeletedAt] datetime2 NULL,
        CONSTRAINT [PK_QuizAttemptDetails] PRIMARY KEY ([Id]),
        CONSTRAINT [FK_QuizAttemptDetails_QuizAnswers_SelectedAnswerId] FOREIGN KEY ([SelectedAnswerId]) REFERENCES [QuizAnswers] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_QuizAttemptDetails_QuizAttempts_AttemptId] FOREIGN KEY ([AttemptId]) REFERENCES [QuizAttempts] ([Id]) ON DELETE NO ACTION,
        CONSTRAINT [FK_QuizAttemptDetails_QuizQuestions_QuestionId] FOREIGN KEY ([QuestionId]) REFERENCES [QuizQuestions] ([Id]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Categories_ParentId] ON [Categories] ([ParentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Categories_Slug] ON [Categories] ([Slug]) WHERE [Deleted] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Courses_CategoryId] ON [Courses] ([CategoryId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Courses_InstructorId] ON [Courses] ([InstructorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Courses_Slug] ON [Courses] ([Slug]) WHERE [Deleted] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Earnings_CourseId] ON [Earnings] ([CourseId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Earnings_InstructorId] ON [Earnings] ([InstructorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Earnings_OrderId] ON [Earnings] ([OrderId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Earnings_OrderItemId] ON [Earnings] ([OrderItemId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Enrollments_CourseId] ON [Enrollments] ([CourseId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Enrollments_StudentId] ON [Enrollments] ([StudentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_InstructorWallets_InstructorId] ON [InstructorWallets] ([InstructorId]) WHERE [Deleted] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_LessonProgresses_LessonId] ON [LessonProgresses] ([LessonId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_LessonProgresses_StudentId] ON [LessonProgresses] ([StudentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Lessons_SectionId] ON [Lessons] ([SectionId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_OrderItems_CourseId] ON [OrderItems] ([CourseId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_OrderItems_OrderId] ON [OrderItems] ([OrderId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Orders_OrderCode] ON [Orders] ([OrderCode]) WHERE [OrderCode] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Orders_StudentId] ON [Orders] ([StudentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_PasswordResetTokens_Token] ON [PasswordResetTokens] ([Token]) WHERE [Token] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_PasswordResetTokens_UserId] ON [PasswordResetTokens] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_PaymentTransactions_OrderId] ON [PaymentTransactions] ([OrderId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_PaymentTransactions_TransactionCode] ON [PaymentTransactions] ([TransactionCode]) WHERE [TransactionCode] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAnswers_QuestionId] ON [QuizAnswers] ([QuestionId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAttemptDetails_AttemptId] ON [QuizAttemptDetails] ([AttemptId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAttemptDetails_QuestionId] ON [QuizAttemptDetails] ([QuestionId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAttemptDetails_SelectedAnswerId] ON [QuizAttemptDetails] ([SelectedAnswerId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAttempts_QuizId] ON [QuizAttempts] ([QuizId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizAttempts_StudentId] ON [QuizAttempts] ([StudentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_QuizQuestions_QuizId] ON [QuizQuestions] ([QuizId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Quizzes_LessonId] ON [Quizzes] ([LessonId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Reviews_CourseId] ON [Reviews] ([CourseId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Reviews_StudentId] ON [Reviews] ([StudentId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Sections_CourseId] ON [Sections] ([CourseId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_UserRoles_RoleId] ON [UserRoles] ([RoleId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_UserRoles_UserId] ON [UserRoles] ([UserId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_Users_Email] ON [Users] ([Email]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Users_Username] ON [Users] ([Username]) WHERE [Deleted] = 0');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    CREATE INDEX [IX_WithdrawalRequests_InstructorId] ON [WithdrawalRequests] ([InstructorId]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261112025721_InitialCreate'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261112025721_InitialCreate', N'10.0.0');
END;

COMMIT;
GO

