-- API Forge Database Setup
-- Run this SQL in your Supabase SQL Editor

-- Create request_history table
CREATE TABLE IF NOT EXISTS public.request_history (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    url TEXT NOT NULL,
    method TEXT NOT NULL,
    headers JSONB,
    body TEXT,
    response_status INTEGER,
    response_time INTEGER,
    response_body TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create collections table
CREATE TABLE IF NOT EXISTS public.collections (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create collection_requests table
CREATE TABLE IF NOT EXISTS public.collection_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    name TEXT,
    url TEXT NOT NULL,
    method TEXT NOT NULL,
    headers JSONB,
    body TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_request_history_user_id ON public.request_history(user_id);
CREATE INDEX IF NOT EXISTS idx_request_history_created_at ON public.request_history(created_at);
CREATE INDEX IF NOT EXISTS idx_collections_user_id ON public.collections(user_id);
CREATE INDEX IF NOT EXISTS idx_collection_requests_collection_id ON public.collection_requests(collection_id);

-- Enable Row Level Security
ALTER TABLE public.request_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collection_requests ENABLE ROW LEVEL SECURITY;

-- Create policies for request_history
CREATE POLICY "Users can view their own request history" ON public.request_history
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own request history" ON public.request_history
    FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Create policies for collections
CREATE POLICY "Users can view their own collections" ON public.collections
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own collections" ON public.collections
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own collections" ON public.collections
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own collections" ON public.collections
    FOR DELETE USING (auth.uid() = user_id);

-- Create policies for collection_requests
CREATE POLICY "Users can view their own collection requests" ON public.collection_requests
    FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own collection requests" ON public.collection_requests
    FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own collection requests" ON public.collection_requests
    FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own collection requests" ON public.collection_requests
    FOR DELETE USING (auth.uid() = user_id);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers for updated_at
CREATE TRIGGER update_collections_updated_at
    BEFORE UPDATE ON public.collections
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_collection_requests_updated_at
    BEFORE UPDATE ON public.collection_requests
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
