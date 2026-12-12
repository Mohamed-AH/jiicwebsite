-- When the YouTube sync last saw each video; videos missing from a full pass are marked hidden = 2 (gone from YouTube).
ALTER TABLE videos ADD COLUMN last_seen TEXT;
ALTER TABLE playlists ADD COLUMN last_seen TEXT;
