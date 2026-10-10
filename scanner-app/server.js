require('dotenv').config({ path: '../.env' });
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public')); // Serve frontend files

// Supabase Configuration
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error("Missing SUPABASE_URL or SUPABASE_KEY in .env");
}

const supabase = createClient(supabaseUrl, supabaseKey);

// API Endpoint to verify ticket
app.get('/api/verify-ticket/:id', async (req, res) => {
    try {
        const ticketId = req.params.id;
        const tableName = process.env.SUPABASE_TABLE_NAME || 'attendees';

        // Query Supabase for the ticket record
        const { data, error } = await supabase
            .from(tableName)
            .select('*')
            .eq('id', ticketId)
            .single();

        if (error) {
            console.error("Supabase Error:", error.message);
            return res.status(404).json({ success: false, message: 'Ticket not found or invalid ID.' });
        }

        if (!data) {
            return res.status(404).json({ success: false, message: 'Ticket not found.' });
        }

        // Check if already scanned
        if (data.scanned) {
            return res.status(400).json({ success: false, message: 'Ticket has already been scanned!', data: data });
        }

        // Mark as scanned
        const scannedTime = new Date().toISOString();
        const { error: updateError } = await supabase.from(tableName).update({ 
            scanned: true,
            scanned_at: scannedTime
        }).eq('id', ticketId);
        if (updateError) {
             console.error("Supabase Update Error:", updateError.message);
        }

        return res.json({
            success: true,
            message: 'Ticket is valid.',
            data: data
        });

    } catch (err) {
        console.error("Server Error:", err);
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
});

// API Endpoint for Login
app.post('/api/login', async (req, res) => {
    try {
        const { password } = req.body;
        const email = 'testuser@garbanight.com'; // Hardcoded test user email
        
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: password
        });

        if (error) {
            return res.json({ success: false, message: 'Invalid password' });
        }
        
        return res.json({ success: true, token: data.session.access_token });
    } catch (err) {
        return res.status(500).json({ success: false, message: 'Server error' });
    }
});

// API Endpoint to get scan history
app.get('/api/history', async (req, res) => {
    try {
        const tableName = process.env.SUPABASE_TABLE_NAME || 'attendees';
        
        const { data, error } = await supabase
            .from(tableName)
            .select('name, roll, scanned_at')
            .eq('scanned', true)
            .order('scanned_at', { ascending: false, nullsFirst: false })
            .limit(50); // Show last 50 entries
            
        if (error) {
            console.error("History Error:", error.message);
            return res.json({ success: false, data: [] });
        }
        
        return res.json({ success: true, data: data || [] });
    } catch (err) {
        return res.status(500).json({ success: false });
    }
});

// API Endpoint to get stats
app.get('/api/stats', async (req, res) => {
    try {
        const tableName = process.env.SUPABASE_TABLE_NAME || 'attendees';
        
        const { count: totalCount, error: totalError } = await supabase
            .from(tableName)
            .select('*', { count: 'exact', head: true });
            
        const { count: scannedCount, error: scannedError } = await supabase
            .from(tableName)
            .select('*', { count: 'exact', head: true })
            .eq('scanned', true);
            
        if (totalError || scannedError) {
            return res.json({ success: false });
        }
        
        return res.json({ success: true, total: totalCount || 0, scanned: scannedCount || 0 });
    } catch (err) {
        return res.status(500).json({ success: false });
    }
});

if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`QR Scanner App listening at http://localhost:${port}`);
    });
}

module.exports = app;
