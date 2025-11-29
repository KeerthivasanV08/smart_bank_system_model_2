import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? ""
    );

    // Get all approved loans
    const { data: activeLoans, error } = await supabaseClient
      .from("loans")
      .select(
        `
        id,
        amount,
        interest_rate,
        emi,
        customers (
          name
        )
      `
      )
      .eq("status", "approved");

    if (error) {
      console.error("Error fetching loans:", error);
      throw error;
    }

    console.log(`Processing ${activeLoans?.length || 0} active loans`);

    // Calculate monthly interest for each loan
    const calculations = activeLoans?.map((loan: any) => {
      const monthlyInterest = (loan.amount * loan.interest_rate) / (12 * 100);
      const principalPortion = loan.emi - monthlyInterest;
      const remainingBalance = loan.amount - principalPortion;

      return {
        loan_id: loan.id,
        customer_name: loan.customers?.name || "Unknown",
        emi: loan.emi,
        monthly_interest: monthlyInterest.toFixed(2),
        principal_portion: principalPortion.toFixed(2),
        remaining_balance: Math.max(0, remainingBalance).toFixed(2),
      };
    });

    // In production, you would:
    // 1. Update loan records with new balances
    // 2. Create payment records
    // 3. Send payment reminders
    // 4. Generate monthly statements

    return new Response(
      JSON.stringify({
        success: true,
        loansProcessed: calculations?.length || 0,
        calculations,
        timestamp: new Date().toISOString(),
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error in auto-interest-calculation function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});