const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();

// Initialize Supabase client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY
);

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'API Forge Backend Server',
    status: 'Running',
    endpoints: {
      'GET /': 'API information',
      'GET /test': 'Test endpoint',
      'POST /proxy': 'API proxy endpoint',
      'GET /history': 'Get request history',
      'POST /history': 'Save request history',
      'GET /collections': 'Get collections',
      'POST /collections': 'Create collection',
      'PUT /collections/:id': 'Update collection',
      'DELETE /collections/:id': 'Delete collection',
      'POST /collections/:id/requests': 'Add request to collection',
      'GET /collections/:id/requests': 'Get collection requests'
    },
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// Test endpoint
app.get('/test', (req, res) => {
  res.json({ message: 'Backend is working!', timestamp: new Date().toISOString() });
});

// Request History endpoints
app.get('/history', async (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const { data, error } = await supabase
      .from('request_history')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    console.error('History fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/history', async (req, res) => {
  try {
    const { user_id, url, method, headers, body, response_status, response_time, response_body } = req.body;

    if (!user_id || !url || !method) {
      return res.status(400).json({ error: 'User ID, URL, and method are required' });
    }

    const { data, error } = await supabase
      .from('request_history')
      .insert({
        user_id,
        url,
        method,
        headers,
        body,
        response_status,
        response_time,
        response_body
      })
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('History save error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Collections endpoints
app.get('/collections', async (req, res) => {
  try {
    const { user_id } = req.query;
    if (!user_id) {
      return res.status(400).json({ error: 'User ID is required' });
    }

    const { data, error } = await supabase
      .from('collections')
      .select('*')
      .eq('user_id', user_id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    console.error('Collections fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/collections', async (req, res) => {
  try {
    const { user_id, name, description } = req.body;

    if (!user_id || !name) {
      return res.status(400).json({ error: 'User ID and collection name are required' });
    }

    const { data, error } = await supabase
      .from('collections')
      .insert({
        user_id,
        name,
        description
      })
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Collection create error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.put('/collections/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description } = req.body;

    const { data, error } = await supabase
      .from('collections')
      .update({ name, description })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Collection update error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/collections/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Delete collection requests first
    await supabase
      .from('collection_requests')
      .delete()
      .eq('collection_id', id);

    // Then delete the collection
    const { error } = await supabase
      .from('collections')
      .delete()
      .eq('id', id);

    if (error) throw error;
    res.json({ message: 'Collection deleted successfully' });
  } catch (error) {
    console.error('Collection delete error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Collection Requests endpoints
app.get('/collections/:id/requests', async (req, res) => {
  try {
    const { id } = req.params;

    const { data, error } = await supabase
      .from('collection_requests')
      .select('*')
      .eq('collection_id', id)
      .order('created_at', { ascending: false });

    if (error) throw error;
    res.json(data || []);
  } catch (error) {
    console.error('Collection requests fetch error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/collections/:id/requests', async (req, res) => {
  try {
    const { id } = req.params;
    const { user_id, url, method, headers, body, name } = req.body;

    if (!user_id || !url || !method) {
      return res.status(400).json({ error: 'User ID, URL, and method are required' });
    }

    const { data, error } = await supabase
      .from('collection_requests')
      .insert({
        collection_id: id,
        user_id,
        url,
        method,
        headers,
        body,
        name
      })
      .select()
      .single();

    if (error) throw error;
    res.json(data);
  } catch (error) {
    console.error('Collection request add error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/proxy', async (req, res) => {
  const { url, method, headers, body, save_to_history, user_id } = req.body;

  // Validate URL
  if (!url || !url.trim()) {
    return res.status(400).json({ error: 'URL is required' });
  }

  try {
    new URL(url.startsWith('http') ? url : `https://${url}`);
  } catch {
    return res.status(400).json({ error: 'Invalid URL format' });
  }

  const start = Date.now();
  try {
    const fetchOptions = {
      method,
      headers: headers || {},
    };

    // Only add body for methods that support it
    if (method !== 'GET' && method !== 'HEAD' && body) {
      fetchOptions.body = body;
    }

    const response = await fetch(url, fetchOptions);
    const data = await response.text();
    const time = Date.now() - start;

    // Save to history if requested
    if (save_to_history && user_id) {
      try {
        await supabase
          .from('request_history')
          .insert({
            user_id,
            url,
            method,
            headers,
            body,
            response_status: response.status,
            response_time: time,
            response_body: data
          });
      } catch (historyError) {
        console.error('History save error:', historyError);
        // Don't fail the request if history save fails
      }
    }

    res.json({
      status: response.status,
      time,
      headers: Object.fromEntries(response.headers.entries()),
      body: data,
    });
  } catch (error) {
    console.error('Proxy error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
