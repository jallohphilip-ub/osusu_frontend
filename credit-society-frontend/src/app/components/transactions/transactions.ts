import { Component, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { TransactionService } from '../../services/transaction.service';
import { AccountService } from '../../services/account.service';
import { AccountRefreshService } from '../../services/account-refresh.service';
import { MemberService } from '../../services/member.service';
import { LoanService } from '../../services/loan.service';
import { Transaction, TransactionType, TransactionStatus } from '../../models/transaction.model';
import { Account } from '../../models/account.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-transactions',
  imports: [CommonModule, FormsModule, ReactiveFormsModule],
  templateUrl: './transactions.html',
  styleUrl: './transactions.css',
})
export class Transactions implements OnInit {
  transactions = signal<Transaction[]>([]);
  allTransactions = signal<Transaction[]>([]);
  accounts = signal<Account[]>([]);
  selectedTransaction = signal<Transaction | null>(null);
  showDepositForm = signal(false);
  showWithdrawalForm = signal(false);
  showTransferForm = signal(false);
  showLoanRequestForm = signal(false);
  showPaymentForm = signal(false);
  loading = signal(false);
  searchTerm = signal('');
  depositForm: FormGroup;
  withdrawalForm: FormGroup;
  transferForm: FormGroup;
  loanRequestForm: FormGroup;
  paymentForm: FormGroup;
  members = signal<any[]>([]);
  loans = signal<any[]>([]);

  constructor(
    private transactionService: TransactionService,
    private accountService: AccountService,
    private accountRefreshService: AccountRefreshService,
    private memberService: MemberService,
    private loanService: LoanService,
    private fb: FormBuilder
  ) {
    this.depositForm = this.fb.group({
      accountId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      description: ['', Validators.required]
    });

    this.withdrawalForm = this.fb.group({
      accountId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      description: ['', Validators.required]
    });

    this.transferForm = this.fb.group({
      fromAccountId: ['', Validators.required],
      toAccountId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      description: ['', Validators.required]
    });

    this.loanRequestForm = this.fb.group({
      loanType: ['PERSONAL', Validators.required],
      principalAmount: ['', [Validators.required, Validators.min(1000)]],
      interestRate: ['', [Validators.required, Validators.min(0.1), Validators.max(50)]],
      loanTermMonths: ['', [Validators.required, Validators.min(1), Validators.max(360)]],
      startDate: ['', Validators.required],
      purpose: ['', Validators.maxLength(500)],
      memberId: ['', Validators.required]
    });

    this.paymentForm = this.fb.group({
      loanId: ['', Validators.required],
      amount: ['', [Validators.required, Validators.min(0.01)]],
      description: ['', Validators.required]
    });
  }

  ngOnInit() {
    // Load accounts first, then load transactions after accounts are available
    this.accountService.getAllAccounts().subscribe({
      next: (accounts) => {
        console.log('Loaded accounts:', accounts);
        this.accounts.set(accounts);
        // Now load transactions after accounts are available
        this.loadTransactions();
      },
      error: (error) => {
        console.error('Error loading accounts:', error);
        // Load transactions anyway even if accounts fail
        this.loadTransactions();
      }
    });
    
    // Load members and loans
    this.loadMembers();
    this.loadLoans();
  }

  loadMembers() {
    this.memberService.getAllMembers().subscribe({
      next: (members) => this.members.set(members),
      error: (error) => console.error('Error loading members:', error)
    });
  }

  loadLoans() {
    this.loanService.getAllLoans().subscribe({
      next: (loans) => {
        // Filter only active loans for payment
        const activeLoans = loans.filter((l: any) => l.loanStatus === 'ACTIVE' && l.outstandingBalance > 0);
        this.loans.set(activeLoans);
      },
      error: (error) => console.error('Error loading loans:', error)
    });
  }

  loadTransactions() {
    this.loading.set(true);
    this.transactionService.getAllTransactions().subscribe({
      next: (transactions) => {
        console.log('=== LOADING TRANSACTIONS ===');
        console.log('Raw transactions from backend:', transactions);
        console.log('Number of transactions:', transactions.length);
        
        // Map account.id to accountId for easier access
        const mappedTransactions = transactions.map(t => {
          // Try multiple ways to get the account ID
          let accountId = t.accountId;
          
          if (!accountId && t.account) {
            accountId = t.account.id;
          }
          
          console.log(`Transaction ${t.transactionNumber}:`, {
            originalAccountId: t.accountId,
            accountObject: t.account,
            extractedAccountId: accountId,
            accountIdType: typeof accountId
          });
          
          return {
            ...t,
            accountId: accountId
          };
        });
        
        console.log('Mapped transactions:', mappedTransactions);
        console.log('=== END LOADING TRANSACTIONS ===');
        
        this.allTransactions.set(mappedTransactions);
        this.transactions.set(mappedTransactions);
        this.loading.set(false);
      },
      error: (error) => {
        console.error('Error loading transactions:', error);
        this.loading.set(false);
      }
    });
  }

  loadAccounts() {
    this.accountService.getAllAccounts().subscribe({
      next: (accounts) => {
        console.log('Reloading accounts:', accounts);
        this.accounts.set(accounts);
      },
      error: (error) => console.error('Error loading accounts:', error)
    });
  }

  searchTransactions() {
    if (this.searchTerm().trim()) {
      const filtered = this.allTransactions().filter(transaction => 
        transaction.transactionNumber?.toLowerCase().includes(this.searchTerm().toLowerCase()) ||
        transaction.description?.toLowerCase().includes(this.searchTerm().toLowerCase()) ||
        transaction.referenceNumber?.toLowerCase().includes(this.searchTerm().toLowerCase())
      );
      this.transactions.set(filtered);
    } else {
      this.transactions.set(this.allTransactions());
    }
  }

  openDepositForm() {
    this.showDepositForm.set(true);
    this.depositForm.reset();
  }

  openWithdrawalForm() {
    this.showWithdrawalForm.set(true);
    this.withdrawalForm.reset();
  }

  openTransferForm() {
    this.showTransferForm.set(true);
    this.transferForm.reset();
  }

  openLoanRequestForm() {
    this.showLoanRequestForm.set(true);
    this.loanRequestForm.reset();
    this.loanRequestForm.patchValue({
      loanType: 'PERSONAL',
      startDate: new Date().toISOString().split('T')[0]
    });
  }

  openPaymentForm() {
    this.showPaymentForm.set(true);
    this.paymentForm.reset();
  }

  closeForm() {
    this.showDepositForm.set(false);
    this.showWithdrawalForm.set(false);
    this.showTransferForm.set(false);
    this.showLoanRequestForm.set(false);
    this.showPaymentForm.set(false);
    this.depositForm.reset();
    this.withdrawalForm.reset();
    this.transferForm.reset();
    this.loanRequestForm.reset();
    this.paymentForm.reset();
  }

  onLoanRequest() {
    if (this.loanRequestForm.valid) {
      const loanData = {
        ...this.loanRequestForm.value,
        loanStatus: 'PENDING'
      };
      
      this.loanService.createLoan(loanData).subscribe({
        next: () => {
          this.loadLoans();
          this.closeForm();
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: 'Loan request submitted successfully!',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (error) => {
          console.error('Error submitting loan request:', error);
          Swal.fire({
            icon: 'error',
            title: 'Request Failed',
            text: 'Failed to submit loan request. Please try again.'
          });
        }
      });
    } else {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please fill in all required fields correctly.'
      });
    }
  }

  onLoanPayment() {
    if (this.paymentForm.valid) {
      const { loanId, amount, description } = this.paymentForm.value;
      
      this.loanService.makeLoanPayment(loanId, amount, description).subscribe({
        next: () => {
          this.loadLoans();
          this.loadTransactions();
          this.loadAccounts();
          this.accountRefreshService.triggerRefresh();
          this.closeForm();
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: 'Loan payment processed successfully!',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (error) => {
          console.error('Error processing loan payment:', error);
          Swal.fire({
            icon: 'error',
            title: 'Payment Failed',
            text: 'Failed to process loan payment. Please try again.'
          });
        }
      });
    } else {
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please fill in all required fields correctly.'
      });
    }
  }

  onDeposit() {
    console.log('onDeposit called');
    console.log('Deposit form valid:', this.depositForm.valid);
    console.log('Deposit form value:', this.depositForm.value);
    
    // Mark all fields as touched to show validation errors
    Object.keys(this.depositForm.controls).forEach(key => {
      this.depositForm.get(key)?.markAsTouched();
    });
    
    if (this.depositForm.valid) {
      const { accountId, amount, description } = this.depositForm.value;
      console.log('Processing deposit:', { accountId, amount, description });
      this.transactionService.processDeposit(Number(accountId), Number(amount), description).subscribe({
        next: () => {
          console.log('Deposit successful');
          this.loadTransactions();
          this.loadAccounts();
          this.accountRefreshService.triggerRefresh(); // Notify accounts page
          this.closeForm();
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: 'Deposit processed successfully!',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (error) => {
          console.error('Error processing deposit:', error);
          let errorMessage = 'Failed to process deposit. ';
          if (error.status === 400) {
            errorMessage += 'Please ensure the selected account is ACTIVE and all fields are filled correctly.';
          } else {
            errorMessage += error.error?.message || error.message || 'Please try again.';
          }
          Swal.fire({
            icon: 'error',
            title: 'Deposit Failed',
            text: errorMessage
          });
        }
      });
    } else {
      console.log('Deposit form invalid');
      Object.keys(this.depositForm.controls).forEach(key => {
        const control = this.depositForm.get(key);
        if (control?.invalid) {
          console.log(`${key} is invalid:`, control.errors);
        }
      });
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please fill in all required fields correctly for deposit.'
      });
    }
  }

  onWithdrawal() {
    console.log('onWithdrawal called');
    console.log('Withdrawal form valid:', this.withdrawalForm.valid);
    console.log('Withdrawal form value:', this.withdrawalForm.value);
    
    // Mark all fields as touched to show validation errors
    Object.keys(this.withdrawalForm.controls).forEach(key => {
      this.withdrawalForm.get(key)?.markAsTouched();
    });
    
    if (this.withdrawalForm.valid) {
      const { accountId, amount, description } = this.withdrawalForm.value;
      console.log('Processing withdrawal:', { accountId, amount, description });
      this.transactionService.processWithdrawal(Number(accountId), Number(amount), description).subscribe({
        next: () => {
          console.log('Withdrawal successful');
          this.loadTransactions();
          this.loadAccounts();
          this.accountRefreshService.triggerRefresh(); // Notify accounts page
          this.closeForm();
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: 'Withdrawal processed successfully!',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (error) => {
          console.error('Error processing withdrawal:', error);
          let errorMessage = 'Failed to process withdrawal. ';
          if (error.status === 400) {
            errorMessage += 'Please ensure the selected account is ACTIVE, has sufficient balance, and all fields are filled correctly.';
          } else {
            errorMessage += error.error?.message || error.message || 'Please try again.';
          }
          Swal.fire({
            icon: 'error',
            title: 'Withdrawal Failed',
            text: errorMessage
          });
        }
      });
    } else {
      console.log('Withdrawal form invalid');
      Object.keys(this.withdrawalForm.controls).forEach(key => {
        const control = this.withdrawalForm.get(key);
        if (control?.invalid) {
          console.log(`${key} is invalid:`, control.errors);
        }
      });
      Swal.fire({
        icon: 'warning',
        title: 'Validation Error',
        text: 'Please fill in all required fields correctly for withdrawal.'
      });
    }
  }

  onTransfer() {
    if (this.transferForm.valid) {
      const { fromAccountId, toAccountId, amount, description } = this.transferForm.value;
      if (fromAccountId === toAccountId) {
        Swal.fire({
          icon: 'warning',
          title: 'Invalid Transfer',
          text: 'Source and destination accounts cannot be the same'
        });
        return;
      }
      
      this.transactionService.processTransfer(fromAccountId, toAccountId, amount, description).subscribe({
        next: () => {
          this.loadTransactions();
          this.loadAccounts();
          this.accountRefreshService.triggerRefresh(); // Notify accounts page
          this.closeForm();
          Swal.fire({
            icon: 'success',
            title: 'Success!',
            text: 'Transfer completed successfully!',
            timer: 2000,
            showConfirmButton: false
          });
        },
        error: (error) => {
          console.error('Error processing transfer:', error);
          Swal.fire({
            icon: 'error',
            title: 'Transfer Failed',
            text: 'Failed to process transfer. Please try again.'
          });
        }
      });
    }
  }

  getAccountInfo(accountId: number | undefined): string {
    if (!accountId) {
      console.warn('getAccountInfo: No accountId provided');
      return 'Unknown Account';
    }
    
    const accounts = this.accounts();
    if (!accounts || accounts.length === 0) {
      console.warn('getAccountInfo: No accounts loaded yet');
      return 'Loading...';
    }
    
    // Convert to number if it's a string
    const numericAccountId = typeof accountId === 'string' ? parseInt(accountId, 10) : accountId;
    
    const account = accounts.find(a => a.id === numericAccountId);
    
    if (account) {
      return `${account.accountNumber} (${account.accountType})`;
    } else {
      console.warn(`getAccountInfo: Account not found for id: ${numericAccountId}. Available account IDs:`, accounts.map(a => a.id));
      return 'Unknown Account';
    }
  }

  deleteTransaction(transaction: Transaction) {
    Swal.fire({
      title: 'Are you sure?',
      text: `Do you want to delete transaction ${transaction.transactionNumber}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!'
    }).then((result) => {
      if (result.isConfirmed) {
        this.transactionService.deleteTransaction(transaction.id!).subscribe({
          next: () => {
            this.loadTransactions();
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: 'Transaction deleted successfully.',
              timer: 2000,
              showConfirmButton: false
            });
          },
          error: (error) => {
            console.error('Error deleting transaction:', error);
            Swal.fire({
              icon: 'error',
              title: 'Error',
              text: 'Failed to delete transaction. Please try again.'
            });
          }
        });
      }
    });
  }

  deleteAllTransactions() {
    Swal.fire({
      title: 'Delete All Transactions?',
      text: 'This will permanently delete ALL transactions. This action cannot be undone!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete all!',
      cancelButtonText: 'Cancel'
    }).then((result) => {
      if (result.isConfirmed) {
        this.transactionService.deleteAllTransactions().subscribe({
          next: () => {
            this.loadTransactions();
            Swal.fire({
              icon: 'success',
              title: 'Deleted!',
              text: 'All transactions have been deleted successfully.',
              timer: 2000,
              showConfirmButton: false
            });
          },
          error: (error) => {
            console.error('Error deleting all transactions:', error);
            Swal.fire({
              icon: 'error',
              title: 'Error',
              text: 'Failed to delete transactions. Please try again.'
            });
          }
        });
      }
    });
  }

  getTransactionTypeClass(type: TransactionType): string {
    switch (type) {
      case TransactionType.DEPOSIT:
      case TransactionType.TRANSFER_IN:
      case TransactionType.INTEREST_CREDIT:
      case TransactionType.LOAN_DISBURSEMENT:
        return 'transaction-credit';
      case TransactionType.WITHDRAWAL:
      case TransactionType.TRANSFER_OUT:
      case TransactionType.FEE_DEBIT:
      case TransactionType.LOAN_PAYMENT:
        return 'transaction-debit';
      default:
        return '';
    }
  }
}
