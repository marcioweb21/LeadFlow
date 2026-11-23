-- FlowClean: vários serviços por atendimento, link do Google Maps e novos tipos padrão.

-- Itens do atendimento: [{ "type_id": uuid, "name": text, "price": numeric|null }].
-- service_type_id / service_type_name continuam preenchidos (primeiro item e nomes
-- unidos por " + ") para as telas, filtros e relatórios que já usam esses campos.
alter table public.fc_services
  add column if not exists service_items jsonb not null default '[]'::jsonb,
  add column if not exists maps_url text;

alter table public.fc_customers
  add column if not exists maps_url text;

create index if not exists fc_services_service_items_gin
  on public.fc_services using gin (service_items jsonb_path_ops);

-- Serviços já existentes passam a ter um item correspondente ao tipo atual.
update public.fc_services
set service_items = jsonb_build_array(
  jsonb_build_object('type_id', service_type_id, 'name', service_type_name, 'price', price)
)
where service_items = '[]'::jsonb;

-- Novos tipos padrão em todas as organizações do FlowClean. Os antigos ficam
-- inativos (não apagados) para manter o histórico dos serviços já feitos.
update public.fc_service_types t
set active = false, position = position + 100
where t.name not in ('Higienização', 'Impermeabilização', 'Retirada/devolução de tapete', 'Retoque');

insert into public.fc_service_types (organization_id, name, position, active)
select o.organization_id, n.name, n.position, true
from (select distinct organization_id from public.fc_service_types) o
cross join (values
  ('Higienização', 0),
  ('Impermeabilização', 1),
  ('Retirada/devolução de tapete', 2),
  ('Retoque', 3)
) as n(name, position)
where not exists (
  select 1 from public.fc_service_types x
  where x.organization_id = o.organization_id and x.name = n.name
);
