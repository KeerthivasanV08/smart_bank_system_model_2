import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const FRAUD_THRESHOLD = 10000; // Flag transactions above $10,000

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );

    // Get transactions from the last 24 hours
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    const { data: suspiciousTransactions, error } = await supabaseClient
      .from("transactions")
      .select(
        `
        id,
        amount,
        type,
        date,
        accounts (
          id,
          type,
          customers (
            name,
            phone
          )
        )
      `
      )
      .gte("date", yesterday.toISOString())
      .gt("amount", FRAUD_THRESHOLD);

    if (error) {
      console.error("Error fetching transactions:", error);
      throw error;
    }

    console.log(
      `Found ${suspiciousTransactions?.length || 0} potentially fraudulent transactions`
    );

    // In production, you would trigger alerts/notifications here
    const fraudAlerts = suspiciousTransactions?.map((transaction: any) => ({
      transaction_id: transaction.id,
      customer_name: transaction.accounts?.customers?.name || "Unknown",
      amount: transaction.amount,
      type: transaction.type,
      date: transaction.date,
      account_type: transaction.accounts?.type || "Unknown",
      severity: transaction.amount > 50000 ? "HIGH" : "MEDIUM",
      message: `Suspicious ${transaction.type} of $${transaction.amount} detected`,
    }));

    return new Response(
      JSON.stringify({
        success: true,
        fraudAlertsGenerated: fraudAlerts?.length || 0,
        alerts: fraudAlerts,
        threshold: FRAUD_THRESHOLD,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error in fraud-detection function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});