import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Wallet, ArrowDownCircle, ArrowUpCircle } from "lucide-react";

interface Account {
  id: string;
  customer_id: string;
  type: string;
  balance: number;
  status: string;
  created_at: string;
  customers: {
    name: string;
  };
}

const Accounts = () => {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isTransactionDialogOpen, setIsTransactionDialogOpen] = useState(false);
  const [selectedAccount, setSelectedAccount] = useState<Account | null>(null);
  const [formData, setFormData] = useState({
    customer_id: "",
    type: "",
    balance: "0",
  });
  const [transactionData, setTransactionData] = useState({
    type: "deposit",
    amount: "",
  });
  const { toast } = useToast();

  useEffect(() => {
    fetchAccounts();
    fetchCustomers();
  }, []);

  const fetchAccounts = async () => {
    try {
      const { data, error } = await supabase
        .from("accounts")
        .select(`*, customers(name)`)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAccounts(data || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch accounts",
      });
    }
  };

  const fetchCustomers = async () => {
    try {
      const { data, error } = await supabase
        .from("customers")
        .select("id, name")
        .order("name");

      if (error) throw error;
      setCustomers(data || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch customers",
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const accountData = {
        customer_id: formData.customer_id,
        type: formData.type,
        balance: parseFloat(formData.balance),
        status: "active",
      };

      const { error } = await supabase.from("accounts").insert(accountData);

      if (error) throw error;
      toast({ title: "Success", description: "Account created successfully" });

      setIsDialogOpen(false);
      setFormData({ customer_id: "", type: "", balance: "0" });
      fetchAccounts();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    }
  };

  const handleTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;

    try {
      const amount = parseFloat(transactionData.amount);
      const isWithdrawal = transactionData.type === "withdrawal";
      
      if (isWithdrawal && amount > selectedAccount.balance) {
        throw new Error("Insufficient balance");
      }

      const newBalance = isWithdrawal
        ? selectedAccount.balance - amount
        : selectedAccount.balance + amount;

      // Update account balance
      const { error: updateError } = await supabase
        .from("accounts")
        .update({ balance: newBalance })
        .eq("id", selectedAccount.id);

      if (updateError) throw updateError;

      // Record transaction
      const { error: transactionError } = await supabase.from("transactions").insert({
        account_id: selectedAccount.id,
        amount: amount,
        type: transactionData.type,
        description: `${transactionData.type} of $${amount}`,
      });

      if (transactionError) throw transactionError;

      toast({
        title: "Success",
        description: `${transactionData.type} completed successfully`,
      });

      setIsTransactionDialogOpen(false);
      setSelectedAccount(null);
      setTransactionData({ type: "deposit", amount: "" });
      fetchAccounts();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message,
      });
    }
  };

  const openTransactionDialog = (account: Account) => {
    setSelectedAccount(account);
    setIsTransactionDialogOpen(true);
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      active: "default",
      inactive: "secondary",
      suspended: "destructive",
    };
    return variants[status as keyof typeof variants] || "default";
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold mb-2">Accounts</h1>
          <p className="text-muted-foreground">Manage customer accounts</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Create Account
        </Button>
      </div>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center">
            <Wallet className="mr-2 h-5 w-5" />
            Account List
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-md border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Account Type</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {accounts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No accounts found
                    </TableCell>
                  </TableRow>
                ) : (
                  accounts.map((account) => (
                    <TableRow key={account.id}>
                      <TableCell className="font-medium">{account.customers.name}</TableCell>
                      <TableCell>{account.type}</TableCell>
                      <TableCell className="font-mono">
                        ${parseFloat(account.balance.toString()).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadge(account.status) as any}>
                          {account.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedAccount(account);
                            setTransactionData({ type: "deposit", amount: "" });
                            setIsTransactionDialogOpen(true);
                          }}
                        >
                          <ArrowDownCircle className="mr-2 h-4 w-4 text-success" />
                          Deposit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setSelectedAccount(account);
                            setTransactionData({ type: "withdrawal", amount: "" });
                            setIsTransactionDialogOpen(true);
                          }}
                        >
                          <ArrowUpCircle className="mr-2 h-4 w-4 text-destructive" />
                          Withdraw
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Create Account Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Account</DialogTitle>
            <DialogDescription>Add a new account for a customer</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <Label htmlFor="customer">Customer</Label>
                <Select
                  value={formData.customer_id}
                  onValueChange={(value) =>
                    setFormData({ ...formData, customer_id: value })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select customer" />
                  </SelectTrigger>
                  <SelectContent>
                    {customers.map((customer) => (
                      <SelectItem key={customer.id} value={customer.id}>
                        {customer.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="type">Account Type</Label>
                <Select
                  value={formData.type}
                  onValueChange={(value) => setFormData({ ...formData, type: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Savings">Savings</SelectItem>
                    <SelectItem value="Current">Current</SelectItem>
                    <SelectItem value="Fixed Deposit">Fixed Deposit</SelectItem>
                    <SelectItem value="Recurring">Recurring</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="balance">Initial Balance</Label>
                <Input
                  id="balance"
                  type="number"
                  step="0.01"
                  value={formData.balance}
                  onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
                  required
                  min="0"
                />
              </div>
            </div>
            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsDialogOpen(false);
                  setFormData({ customer_id: "", type: "", balance: "0" });
                }}
              >
                Cancel
              </Button>
              <Button type="submit">Create Account</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Transaction Dialog */}
      <Dialog open={isTransactionDialogOpen} onOpenChange={setIsTransactionDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {transactionData.type === "deposit" ? "Deposit" : "Withdraw"} Money
            </DialogTitle>
            <DialogDescription>
              {selectedAccount && (
                <>
                  Account: {selectedAccount.customers.name} ({selectedAccount.type})
                  <br />
                  Current Balance: ${parseFloat(selectedAccount.balance.toString()).toLocaleString()}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleTransaction}>
            <div className="space-y-4">
              <div>
                <Label htmlFor="amount">Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  value={transactionData.amount}
                  onChange={(e) =>
                    setTransactionData({ ...transactionData, amount: e.target.value })
                  }
                  required
                  min="0.01"
                  placeholder="Enter amount"
                />
              </div>
            </div>
            <DialogFooter className="mt-6">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsTransactionDialogOpen(false);
                  setSelectedAccount(null);
                  setTransactionData({ type: "deposit", amount: "" });
                }}
              >
                Cancel
              </Button>
              <Button type="submit">
                {transactionData.type === "deposit" ? "Deposit" : "Withdraw"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Accounts;