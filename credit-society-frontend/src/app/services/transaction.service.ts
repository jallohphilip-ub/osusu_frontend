import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Transaction, TransactionType, TransactionStatus } from '../models/transaction.model';

@Injectable({
  providedIn: 'root'
})
export class TransactionService {
  private endpoint = '/transactions';

  constructor(private apiService: ApiService) {}

  getAllTransactions(): Observable<Transaction[]> {
    return this.apiService.get<Transaction[]>(this.endpoint);
  }

  getTransactionById(id: number): Observable<Transaction> {
    return this.apiService.get<Transaction>(`${this.endpoint}/${id}`);
  }

  getTransactionByTransactionNumber(transactionNumber: string): Observable<Transaction> {
    return this.apiService.get<Transaction>(`${this.endpoint}/transaction-number/${transactionNumber}`);
  }

  getTransactionsByAccountId(accountId: number): Observable<Transaction[]> {
    return this.apiService.get<Transaction[]>(`${this.endpoint}/account/${accountId}`);
  }

  getTransactionsByMemberId(memberId: number): Observable<Transaction[]> {
    return this.apiService.get<Transaction[]>(`${this.endpoint}/member/${memberId}`);
  }

  getTransactionsByType(transactionType: TransactionType): Observable<Transaction[]> {
    return this.apiService.get<Transaction[]>(`${this.endpoint}/type/${transactionType}`);
  }

  createTransaction(transaction: Transaction): Observable<Transaction> {
    const payload = this.transformTransactionForBackend(transaction);
    return this.apiService.post<Transaction>(this.endpoint, payload);
  }

  updateTransaction(id: number, transaction: Transaction): Observable<Transaction> {
    const payload = this.transformTransactionForBackend(transaction);
    return this.apiService.put<Transaction>(`${this.endpoint}/${id}`, payload);
  }

  private transformTransactionForBackend(transaction: Transaction): any {
    const payload: any = {
      transactionType: transaction.transactionType,
      amount: transaction.amount,
      transactionStatus: transaction.transactionStatus
    };
    
    // Transform accountId to account object for backend
    if (transaction.accountId) {
      payload.account = { id: transaction.accountId };
    } else if (transaction.account) {
      payload.account = transaction.account;
    }
    
    // Include other optional fields if present
    if (transaction.transactionNumber) payload.transactionNumber = transaction.transactionNumber;
    if (transaction.description) payload.description = transaction.description;
    if (transaction.referenceNumber) payload.referenceNumber = transaction.referenceNumber;
    if (transaction.id) payload.id = transaction.id;
    
    return payload;
  }

  processDeposit(accountId: number, amount: number, description: string): Observable<Transaction> {
    return this.apiService.post<Transaction>(`${this.endpoint}/deposit`, {
      accountId,
      amount,
      description
    });
  }

  processWithdrawal(accountId: number, amount: number, description: string): Observable<Transaction> {
    return this.apiService.post<Transaction>(`${this.endpoint}/withdrawal`, {
      accountId,
      amount,
      description
    });
  }

  processTransfer(fromAccountId: number, toAccountId: number, amount: number, description: string): Observable<void> {
    return this.apiService.post<void>(`${this.endpoint}/transfer`, {
      fromAccountId,
      toAccountId,
      amount,
      description
    });
  }

  getTransactionsByDateRange(startDate: string, endDate: string): Observable<Transaction[]> {
    return this.apiService.get<Transaction[]>(`${this.endpoint}/date-range`, {
      startDate,
      endDate
    });
  }

  deleteTransaction(id: number): Observable<void> {
    return this.apiService.delete<void>(`${this.endpoint}/${id}`);
  }

  deleteAllTransactions(): Observable<void> {
    return this.apiService.delete<void>(this.endpoint);
  }
}