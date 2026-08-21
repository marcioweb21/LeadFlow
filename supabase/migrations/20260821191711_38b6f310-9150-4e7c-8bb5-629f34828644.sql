ALTER TABLE public.appointments 
ADD COLUMN result_status text,
ADD COLUMN result_notes text,
ADD COLUMN opportunity_value numeric;

COMMENT ON COLUMN public.appointments.result_status IS 'Status final da reunião (avançou, proposta, no_show, etc)';
COMMENT ON COLUMN public.appointments.result_notes IS 'Observações sobre o resultado da reunião';
COMMENT ON COLUMN public.appointments.opportunity_value IS 'Valor da oportunidade identificado na reunião';
