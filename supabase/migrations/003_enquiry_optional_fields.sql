-- Website enquiry form no longer asks for email or highest qualification.
-- Existing rows and the admin CSV export keep those columns; new rows simply leave them empty.
alter table public.enquiries alter column email drop not null;
alter table public.enquiries alter column qualification drop not null;
