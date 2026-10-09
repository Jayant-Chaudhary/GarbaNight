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
        const { error: updateError } = await supabase.from(tableName).update({ scanned: true }).eq('id', ticketId);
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

if (process.env.NODE_ENV !== 'production') {
    app.listen(port, () => {
        console.log(`QR Scanner App listening at http://localhost:${port}`);
    });
}

module.exports = app;
