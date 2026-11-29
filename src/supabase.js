import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://mksksqqgxhtrfvqdmcvf.supabase.co";
const supabaseKey = "sb_publishable_ewG0c_loAu_nRRKoeg6ReQ_JrU521g-";

export const supabase = createClient(supabaseUrl, supabaseKey);