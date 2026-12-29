CREATE TABLE public.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  quantity integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Out of Stock',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_items_name_not_blank CHECK (length(trim(name)) > 0),
  CONSTRAINT inventory_items_category_not_blank CHECK (length(trim(category)) > 0),
  CONSTRAINT inventory_items_quantity_nonnegative CHECK (quantity >= 0),
  CONSTRAINT inventory_items_status_valid CHECK (status IN ('In Stock', 'Low Stock', 'Out of Stock'))
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.inventory_items TO anon, authenticated;
GRANT ALL ON public.inventory_items TO service_role;

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view inventory items"
  ON public.inventory_items FOR SELECT TO anon, authenticated
  USING (true);
CREATE POLICY "Anyone can create inventory items"
  ON public.inventory_items FOR INSERT TO anon, authenticated
  WITH CHECK (true);
CREATE POLICY "Anyone can update inventory items"
  ON public.inventory_items FOR UPDATE TO anon, authenticated
  USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete inventory items"
  ON public.inventory_items FOR DELETE TO anon, authenticated
  USING (true);

CREATE INDEX inventory_items_status_idx ON public.inventory_items (status);
CREATE INDEX inventory_items_name_idx ON public.inventory_items (name);
CREATE INDEX inventory_items_updated_at_idx ON public.inventory_items (updated_at DESC);

CREATE FUNCTION public.release_inventory_item(p_item_id uuid, p_quantity integer)
RETURNS public.inventory_items
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  released_item public.inventory_items;
  available_quantity integer;
BEGIN
  IF p_quantity IS NULL OR p_quantity <= 0 THEN
    RAISE EXCEPTION 'Release quantity must be a positive whole number.';
  END IF;

  UPDATE public.inventory_items
  SET
    quantity = quantity - p_quantity,
    status = CASE
      WHEN quantity - p_quantity = 0 THEN 'Out of Stock'
      WHEN quantity - p_quantity <= 5 THEN 'Low Stock'
      ELSE 'In Stock'
    END,
    updated_at = now()
  WHERE id = p_item_id AND quantity >= p_quantity
  RETURNING * INTO released_item;

  IF NOT FOUND THEN
    SELECT quantity INTO available_quantity
    FROM public.inventory_items
    WHERE id = p_item_id;

    IF available_quantity IS NULL THEN
      RAISE EXCEPTION 'Inventory item not found.';
    END IF;

    RAISE EXCEPTION 'Cannot release % units. Only % units are available.', p_quantity, available_quantity;
  END IF;

  RETURN released_item;
END;
$$;

GRANT EXECUTE ON FUNCTION public.release_inventory_item(uuid, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_inventory_item(uuid, integer) TO service_role;

INSERT INTO public.inventory_items (name, category, quantity, status) VALUES
  ('USB-C Cable', 'Accessories', 42, 'In Stock'),
  ('Wireless Mouse', 'Accessories', 8, 'In Stock'),
  ('Laptop Stand', 'Office Equipment', 4, 'Low Stock'),
  ('A4 Copy Paper', 'Office Supplies', 0, 'Out of Stock'),
  ('Ballpoint Pens', 'Office Supplies', 120, 'In Stock'),
  ('Safety Gloves', 'Safety', 5, 'Low Stock'),
  ('Packing Tape', 'Packaging', 24, 'In Stock'),
  ('Bubble Wrap', 'Packaging', 2, 'Low Stock');