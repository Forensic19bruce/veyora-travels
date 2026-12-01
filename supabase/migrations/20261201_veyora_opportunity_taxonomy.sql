-- Additive opportunity taxonomy expansion for education, employment and mobility pathways.
-- Existing records are preserved. Only admins should publish externally sourced listings.
alter table public.opportunities drop constraint if exists opportunities_category_check;
alter table public.opportunities add constraint opportunities_category_check check (category in (
  'employment','scholarship','study','training','internship','fellowship','exchange',
  'tourism','volunteer','conference','travel_grant','graduate_programme',
  'short_course','work_exchange','au_pair','other'
));
