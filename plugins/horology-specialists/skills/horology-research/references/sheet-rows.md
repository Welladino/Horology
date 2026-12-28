# Adding a row to a sheet

The registers and most Pipeline tabs are Sheets tables with hundreds of empty rows at the bottom. An append call puts a new row after the whole table, around row 997, where nobody looks. **Never add a row with an append call**, whatever the connector names it.

1. Just before writing, read the tab's ID column to the end of the tab and find the last used row: Decision ID, Document ID, Proposal ID or Pipeline ID, or URL on the Pages tab. A leftover `FALSE` or other default in another column doesn't make a row used.
2. Write the new row to the first empty row under it, as an exact range such as `Master!A44:S44`, with the connector's ordinary update call. Write rows that belong together, such as an item's Steps, in one call. If the tab has no empty row left, insert one directly under the last used row.
3. Read the row back by its ID. Other runs write to the same tabs at the same time: if another run took that row, leave its record alone, write yours again at the next first empty row and read it back again.

If a row already sits alone far below the others, an earlier append left it there. Use the first empty row under the main block, leave the stray row alone and report it.
