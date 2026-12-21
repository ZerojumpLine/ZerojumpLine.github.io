function Meta(meta)
  for _, category in ipairs(meta.categories or {}) do
    if pandoc.utils.stringify(category) == "First or corresponding author" then
      for _, author in ipairs(meta["by-author"] or {}) do
        if pandoc.utils.stringify(author.name.literal) == "Zeju Li" then
          author.name.literal = pandoc.Inlines{pandoc.Strong(author.name.literal)}
        end
      end
    end
  end
  return meta
end
