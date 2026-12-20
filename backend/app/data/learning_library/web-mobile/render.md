## From HTML to a usable form

A browser parses HTML into a document tree, determines which CSS declarations apply, computes box positions during layout and paints visible pixels. HTML gives controls meaning, while CSS determines appearance. A native button supports keyboard activation without custom event handling.

A responsive form should adapt to the space its parent provides. A fixed width can push controls outside the viewport when users enlarge text.

## Worked example

1. Associate a label and input through matching identifiers.

```html
<form>
  <label for="book">Book title</label>
  <input id="book" name="title" required>
  <button type="submit">Save</button>
</form>
```

2. Apply `input { width: 100%; max-width: 28rem; box-sizing: border-box; }`. With a 16 px root font size, the cap is 448 px.
3. Inside a 300 px parent, the input occupies 300 px including its border and padding. In a 600 px parent it stops at 448 px. Check keyboard focus at both sizes.

## Revision

**Common mistake** — Using a placeholder as the only label. It disappears as the user types.

**Recall** — What connects a label to a control? Matching for and id attributes.
