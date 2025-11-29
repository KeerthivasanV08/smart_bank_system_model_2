-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create customers table
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  age INTEGER CHECK (age > 0 AND age < 150),
  gender TEXT CHECK (gender IN ('Male', 'Female', 'Other')),
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL
);

-- Create accounts table
CREATE TABLE public.accounts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('Savings', 'Current', 'Fixed Deposit', 'Recurring')),
  balance NUMERIC(15, 2) DEFAULT 0 CHECK (balance >= 0),
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create transactions table
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  account_id UUID REFERENCES public.accounts(id) ON DELETE CASCADE NOT NULL,
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  type TEXT NOT NULL CHECK (type IN ('deposit', 'withdrawal', 'transfer')),
  description TEXT,
  date TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Create loans table
CREATE TABLE public.loans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE CASCADE NOT NULL,
  amount NUMERIC(15, 2) NOT NULL CHECK (amount > 0),
  interest_rate NUMERIC(5, 2) NOT NULL CHECK (interest_rate >= 0 AND interest_rate <= 100),
  emi NUMERIC(15, 2) NOT NULL CHECK (emi > 0),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'closed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;

-- RLS Policies for customers
CREATE POLICY "Users can view their own customers"
  ON public.customers FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create their own customers"
  ON public.customers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own customers"
  ON public.customers FOR UPDATE
  USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own customers"
  ON public.customers FOR DELETE
  USING (auth.uid() = user_id);

-- RLS Policies for accounts
CREATE POLICY "Users can view accounts of their customers"
  ON public.accounts FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = accounts.customer_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can create accounts for their customers"
  ON public.accounts FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = accounts.customer_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can update accounts of their customers"
  ON public.accounts FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = accounts.customer_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can delete accounts of their customers"
  ON public.accounts FOR DELETE
  USING (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = accounts.customer_id
    AND customers.user_id = auth.uid()
  ));

-- RLS Policies for transactions
CREATE POLICY "Users can view transactions of their accounts"
  ON public.transactions FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.accounts
    JOIN public.customers ON customers.id = accounts.customer_id
    WHERE accounts.id = transactions.account_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can create transactions for their accounts"
  ON public.transactions FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.accounts
    JOIN public.customers ON customers.id = accounts.customer_id
    WHERE accounts.id = transactions.account_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can update transactions of their accounts"
  ON public.transactions FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.accounts
    JOIN public.customers ON customers.id = accounts.customer_id
    WHERE accounts.id = transactions.account_id
    AND customers.user_id = auth.uid()
  ));

-- RLS Policies for loans
CREATE POLICY "Users can view loans of their customers"
  ON public.loans FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = loans.customer_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can create loans for their customers"
  ON public.loans FOR INSERT
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = loans.customer_id
    AND customers.user_id = auth.uid()
  ));

CREATE POLICY "Users can update loans of their customers"
  ON public.loans FOR UPDATE
  USING (EXISTS (
    SELECT 1 FROM public.customers
    WHERE customers.id = loans.customer_id
    AND customers.user_id = auth.uid()
  ));

-- Create indexes for better performance
CREATE INDEX idx_customers_user_id ON public.customers(user_id);
CREATE INDEX idx_accounts_customer_id ON public.accounts(customer_id);
CREATE INDEX idx_transactions_account_id ON public.transactions(account_id);
CREATE INDEX idx_loans_customer_id ON public.loans(customer_id);
CREATE INDEX idx_transactions_date ON public.transactions(date DESC);

-- Enable realtime for transactions
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;