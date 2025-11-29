import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, Wallet, ArrowLeftRight, Receipt, TrendingUp, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

const Dashboard = () => {
  const [stats, setStats] = useState({
    totalCustomers: 0,
    totalAccounts: 0,
    totalTransactions: 0,
    totalLoans: 0,
  });
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const { toast } = useToast();

  useEffect(() => {
    fetchStats();
    fetchRecentTransactions();

    // Subscribe to realtime transaction updates
    const channel = supabase
      .channel("transactions")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "transactions",
        },
        () => {
          fetchRecentTransactions();
          fetchStats();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchStats = async () => {
    try {
      const [customers, accounts, transactions, loans] = await Promise.all([
        supabase.from("customers").select("id", { count: "exact" }),
        supabase.from("accounts").select("id", { count: "exact" }),
        supabase.from("transactions").select("id", { count: "exact" }),
        supabase.from("loans").select("id", { count: "exact" }),
      ]);

      setStats({
        totalCustomers: customers.count || 0,
        totalAccounts: accounts.count || 0,
        totalTransactions: transactions.count || 0,
        totalLoans: loans.count || 0,
      });
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch statistics",
      });
    }
  };

  const fetchRecentTransactions = async () => {
    try {
      const { data, error } = await supabase
        .from("transactions")
        .select(
          `
          *,
          accounts (
            type,
            customers (
              name
            )
          )
        `
        )
        .order("date", { ascending: false })
        .limit(5);

      if (error) throw error;
      setRecentTransactions(data || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to fetch recent transactions",
      });
    }
  };

  const statCards = [
    {
      title: "Total Customers",
      value: stats.totalCustomers,
      icon: Users,
      color: "text-primary",
    },
    {
      title: "Total Accounts",
      value: stats.totalAccounts,
      icon: Wallet,
      color: "text-info",
    },
    {
      title: "Total Transactions",
      value: stats.totalTransactions,
      icon: ArrowLeftRight,
      color: "text-success",
    },
    {
      title: "Total Loans",
      value: stats.totalLoans,
      icon: Receipt,
      color: "text-warning",
    },
  ];

  const getTransactionBadge = (type: string) => {
    const variants = {
      deposit: "default",
      withdrawal: "destructive",
      transfer: "secondary",
    };
    return variants[type as keyof typeof variants] || "default";
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-4xl font-bold mb-2">Dashboard</h1>
        <p className="text-muted-foreground">Welcome to your banking management system</p>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat, index) => (
          <Card
            key={stat.title}
            className="border-border hover:border-primary transition-all duration-300 hover:shadow-lg"
            style={{ animationDelay: `${index * 100}ms` }}
          >
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.title}
              </CardTitle>
              <stat.icon className={`h-5 w-5 ${stat.color}`} />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
              <div className="flex items-center text-xs text-muted-foreground mt-2">
                <TrendingUp className="h-3 w-3 mr-1" />
                <span>Live data</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent Transactions */}
      <Card className="border-border">
        <CardHeader>
          <CardTitle className="flex items-center">
            <ArrowLeftRight className="mr-2 h-5 w-5" />
            Recent Transactions
          </CardTitle>
        </CardHeader>
        <CardContent>
          {recentTransactions.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <AlertCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No transactions yet</p>
            </div>
          ) : (
            <div className="rounded-md border border-border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Account Type</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentTransactions.map((transaction) => (
                    <TableRow key={transaction.id}>
                      <TableCell className="font-medium">
                        {transaction.accounts?.customers?.name || "N/A"}
                      </TableCell>
                      <TableCell>{transaction.accounts?.type}</TableCell>
                      <TableCell>
                        <Badge variant={getTransactionBadge(transaction.type) as any}>
                          {transaction.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono">
                        ${parseFloat(transaction.amount).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        {new Date(transaction.date).toLocaleDateString()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default Dashboard;