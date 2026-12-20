## Signed numbers and text

Bytes acquire meaning from a format. In eight-bit two’s complement, subtract 256 from an unsigned value of at least 128. This trades half the positive range for negatives. For a multibyte integer, endianness specifies which end carries the largest weight.

Unicode assigns code points to text. UTF-8 encodes each code point using one to four bytes. ASCII characters use one byte. A visible symbol can involve several code points, so a byte limit and a character limit can produce different results.

## Worked example

1. Interpret `C3 A9` as two unsigned bytes. Their values are 195 and 169.
2. As signed bytes they are −61 and −87.
3. As UTF-8, strip the lead prefix 110 and continuation prefix 10. Join payloads 00011 and 101001 to get 233, U+00E9, é.
4. Truncating to C3 leaves an incomplete UTF-8 sequence. A strict decoder reports an error.

## Revision

**Common mistake** — Reversing the bytes of UTF-8 text as though it were a little-endian integer corrupts the encoding.

**Recall** — What does FF represent as a signed byte? Minus one.
