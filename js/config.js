import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

const SUPABASE_URL = "https://tmcwcgutodemuisjswsp.supabase.co";
const SUPABASE_KEY = "sb_publishable_nA9V8TBmB5h-NAhL34IyMQ_c1RANcY0";

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
