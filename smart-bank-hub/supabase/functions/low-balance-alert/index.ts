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

    // Check for accounts with balance below 1000
    const { data: lowBalanceAccounts, error } = await supabaseClient
      .from("accounts")
      .select(
        `
        id,
        balance,
        type,
        customers (
          name,
          phone
        )
      `
      )
      .lt("balance", 1000)
      .eq("status", "active");

    if (error) {
      console.error("Error fetching low balance accounts:", error);
      throw error;
    }

    console.log(`Found ${lowBalanceAccounts?.length || 0} accounts with low balance`);

    // In a production environment, you would send alerts here
    // For example: send SMS, email, or push notifications
    const alerts = lowBalanceAccounts?.map((account: any) => ({
      account_id: account.id,
      customer_name: account.customers?.name || "Unknown",
      balance: account.balance,
      account_type: account.type,
      message: `Alert: Your ${account.type} account balance is low: $${account.balance}`,
    }));

    return new Response(
      JSON.stringify({
        success: true,
        alertsGenerated: alerts?.length || 0,
        alerts,
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error: any) {
    console.error("Error in low-balance-alert function:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});