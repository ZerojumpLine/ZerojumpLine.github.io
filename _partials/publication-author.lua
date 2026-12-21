function Meta(meta)
  local authors = meta["by-author"] or {}
  local label = "First or corresponding author"
  local categories = meta.categories or pandoc.List()
  local explicit = false
  for _, category in ipairs(categories) do
    if pandoc.utils.stringify(category) == label then explicit = true end
  end

  for i, author in ipairs(authors) do
    local last = i == #authors and meta.corresponding ~= false
    if (explicit or i == 1 or last) and pandoc.utils.stringify(author.name.literal) == "Zeju Li" then
      if not explicit then
        table.insert(categories, 1, pandoc.Inlines{pandoc.Str(label)})
        meta.categories = categories
      end
      author.name.literal = pandoc.Inlines{pandoc.Strong(author.name.literal)}
      break
    end
  end
  return meta
end
