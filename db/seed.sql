-- Synthetic seed rows only. No real people, addresses or health data.
INSERT INTO clients (full_name, suburb, postcode, latitude, longitude, funding_type, package_level, preferences)
VALUES
  ('Margaret Example', 'Brunswick', '3056', -37.767, 144.963, 'home_care_package', 3, '{"language": "Greek"}'::jsonb),
  ('Bill Sample', 'Coburg', '3058', -37.743, 144.965, 'chsp', NULL, '{"language": "English"}'::jsonb);

INSERT INTO workers (full_name, email, home_suburb, latitude, longitude, languages)
VALUES
  ('Sofia Worker', 'sofia@example.org', 'Brunswick East', -37.762, 144.977, ARRAY['English', 'Greek']),
  ('Priya Nurse', 'priya@example.org', 'Preston', -37.740, 145.000, ARRAY['English', 'Hindi']);
