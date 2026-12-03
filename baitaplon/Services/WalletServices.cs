using baitaplon.Common;
using baitaplon.Data;
using baitaplon.Dtos;
using baitaplon.Entities;
using baitaplon.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace baitaplon.Services;

public class InstructorWalletService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;
    private readonly InstructorWalletHelper _wallets;

    private readonly ILogger<InstructorWalletService> _log;

    public InstructorWalletService(AppDbContext db, ICurrentUser user, InstructorWalletHelper wallets, ILogger<InstructorWalletService> log)
    {
        _log = log;
        _db = db; _user = user; _wallets = wallets;
    }

    public async Task<WalletResponse> GetMyWalletAsync()
    {
        await using var tx = await _db.Database.BeginTransactionAsync();
        var wallet = await _wallets.GetOrCreateForUpdateAsync(_user.UserId);
        await tx.CommitAsync();
        return new WalletResponse { Balance = wallet.Balance, FrozenBalance = wallet.FrozenBalance };
    }

    public async Task<WithdrawalResponse> CreateWithdrawalAsync(CreateWithdrawalRequest request)
    {
        var instructorId = _user.UserId;
        var amount = request.Amount!.Value;

        await using var tx = await _db.Database.BeginTransactionAsync();
        var wallet = await _wallets.GetOrCreateForUpdateAsync(instructorId);
        if (amount > wallet.Balance) throw new BusinessException(ErrorCode.INSUFFICIENT_BALANCE);

        wallet.Balance -= amount;
        wallet.FrozenBalance += amount;

        var withdrawal = new WithdrawalRequestEntity
        {
            InstructorId = instructorId,
            Amount = amount,
            BankName = request.BankName,
            BankAccountNumber = request.BankAccountNumber,
            BankAccountHolder = request.BankAccountHolder,
            Status = "PENDING",
        };
        _db.WithdrawalRequests.Add(withdrawal);
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        _log.LogInformation("Withdrawal requested: instructor {InstructorId}, amount {Amount}", instructorId, amount);

        return (await WithdrawalMapper.ToResponsesAsync(_db, new[] { withdrawal }))[0];
    }

    public async Task<PageResponse<List<WithdrawalResponse>>> FindMyWithdrawalsAsync(int pageNumber, int pageSize)
    {
        var instructorId = _user.UserId;
        pageSize = Math.Max(pageSize, 1);
        var page = Math.Max(pageNumber - 1, 0);
        var query = _db.WithdrawalRequests.AsNoTracking().Where(w => w.InstructorId == instructorId);
        var total = await query.LongCountAsync();
        var rows = await query.OrderByDescending(w => w.CreateDate).Skip(page * pageSize).Take(pageSize).ToListAsync();
        return new PageResponse<List<WithdrawalResponse>>(await WithdrawalMapper.ToResponsesAsync(_db, rows), page + 1, pageSize, total);
    }
}

public class AdminWithdrawalService
{
    private readonly AppDbContext _db;
    private readonly ICurrentUser _user;
    private readonly InstructorWalletHelper _wallets;

    private readonly ILogger<AdminWithdrawalService> _log;

    public AdminWithdrawalService(AppDbContext db, ICurrentUser user, InstructorWalletHelper wallets, ILogger<AdminWithdrawalService> log)
    {
        _log = log;
        _db = db; _user = user; _wallets = wallets;
    }

    public async Task<PageResponse<List<WithdrawalResponse>>> SearchAsync(string status, int pageNumber, int pageSize)
    {
        pageSize = Math.Max(pageSize, 1);
        var page = Math.Max(pageNumber - 1, 0);
        var query = _db.WithdrawalRequests.AsNoTracking().AsQueryable();
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(w => w.Status == status);
        var total = await query.LongCountAsync();
        var rows = await query.OrderByDescending(w => w.CreateDate).Skip(page * pageSize).Take(pageSize).ToListAsync();
        return new PageResponse<List<WithdrawalResponse>>(await WithdrawalMapper.ToResponsesAsync(_db, rows), page + 1, pageSize, total);
    }

    public async Task<WithdrawalResponse> ProcessAsync(long id, ProcessWithdrawalRequest request)
    {
        await using var tx = await _db.Database.BeginTransactionAsync();

        var withdrawal = await _db.WithdrawalRequests.FirstOrDefaultAsync(w => w.Id == id)
                         ?? throw new BusinessException(ErrorCode.WITHDRAWAL_NOT_FOUND);
        if (withdrawal.Status != "PENDING") throw new BusinessException(ErrorCode.INVALID_WITHDRAWAL_STATUS);

        var action = request.Action?.Trim().ToUpperInvariant() ?? "";
        if (action != "APPROVE" && action != "REJECT") throw new BusinessException(ErrorCode.INVALID_WITHDRAWAL_ACTION);
        if (action == "REJECT" && string.IsNullOrWhiteSpace(request.Reason))
            throw new BusinessException(ErrorCode.WITHDRAWAL_REASON_REQUIRED);

        var wallet = await _wallets.GetOrCreateForUpdateAsync(withdrawal.InstructorId);
        wallet.FrozenBalance -= withdrawal.Amount;
        if (action == "APPROVE")
        {
            withdrawal.Status = "APPROVED";
        }
        else
        {
            wallet.Balance += withdrawal.Amount;
            withdrawal.Status = "REJECTED";
            withdrawal.Reason = request.Reason;
        }

        withdrawal.ProcessedBy = _user.UserId;
        withdrawal.ProcessedAt = DateTime.Now;
        await _db.SaveChangesAsync();
        await tx.CommitAsync();
        _log.LogWarning("Withdrawal {Id} {Status} by admin {AdminId}: instructor {InstructorId}, amount {Amount}", withdrawal.Id, withdrawal.Status, _user.UserId, withdrawal.InstructorId, withdrawal.Amount);

        return (await WithdrawalMapper.ToResponsesAsync(_db, new[] { withdrawal }))[0];
    }
}

/// <summary>Shared entity -> WithdrawalResponse mapping (instructor name resolved incl. deleted accounts).</summary>
internal static class WithdrawalMapper
{
    public static async Task<List<WithdrawalResponse>> ToResponsesAsync(AppDbContext db, IEnumerable<WithdrawalRequestEntity> rows)
    {
        var list = rows.ToList();
        var ids = list.Select(w => w.InstructorId).Distinct().ToList();
        var names = await db.Users.IgnoreQueryFilters().AsNoTracking()
            .Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName);

        return list.Select(w => new WithdrawalResponse
        {
            Id = w.Id,
            InstructorId = w.InstructorId,
            InstructorName = names.GetValueOrDefault(w.InstructorId),
            Amount = w.Amount,
            BankName = w.BankName,
            BankAccountNumber = w.BankAccountNumber,
            BankAccountHolder = w.BankAccountHolder,
            Status = w.Status,
            Reason = w.Reason,
            ProcessedBy = w.ProcessedBy,
            ProcessedAt = w.ProcessedAt,
            CreateDate = w.CreateDate,
        }).ToList();
    }
}
