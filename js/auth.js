// Import supabase client from config
import { supabase } from "./config.js";

// Creates our new Supabase Auth user account

export async function signUp(email, password, username = "") {
    const { data, error } = await supabase.auth.signUp({
        email, 
        password,
        options: {
            data: { username }
        }
    });
    if (error) throw error;
    return data; 
}

// Signs in user
export async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email, 
        password, 
    });
    if (error) throw error;
    return data;
}

// Signs out user

export async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

// Fetches the currently authenticated user from Supabase auth 

export async function getCurrentUser() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error) return null;
    return user;
}

// For app.js to be subscribed to auth lifecycle events

export function onAuthStateChange(callback) {
    return supabase.auth.onAuthStateChange((_event, session) => {
        callback(session?.user ?? null);
    });
}