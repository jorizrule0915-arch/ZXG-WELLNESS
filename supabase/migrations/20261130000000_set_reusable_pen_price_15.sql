-- Reusable pen is $15. Checkout charges from public.products, so update the base
-- price and any per-option (color) price overrides stored in the options JSON.
update public.products
set price = 15
where slug = 'pen';

update public.products p
set options = (
  select coalesce(
    jsonb_agg(
      case
        when jsonb_typeof(g.value -> 'values') = 'array' then
          jsonb_set(
            g.value,
            '{values}',
            (
              select coalesce(
                jsonb_agg(
                  case
                    when jsonb_typeof(v.value) = 'object' and v.value ? 'price'
                      then jsonb_set(v.value, '{price}', '15'::jsonb)
                    else v.value
                  end
                  order by v.ordinality
                ),
                '[]'::jsonb
              )
              from jsonb_array_elements(g.value -> 'values') with ordinality as v(value, ordinality)
            )
          )
        when jsonb_typeof(g.value) = 'object' and g.value ? 'price'
          then jsonb_set(g.value, '{price}', '15'::jsonb)
        else g.value
      end
      order by g.ordinality
    ),
    '[]'::jsonb
  )
  from jsonb_array_elements(p.options) with ordinality as g(value, ordinality)
)
where p.slug = 'pen'
  and jsonb_typeof(p.options) = 'array';
