---
'@lit-labs/virtualizer': patch
---

Share one `ScrollerController` among the virtualizers that use the same scroller. A virtualizer's scroll error correction no longer unpins another one, and the scroller's `scroll`, `scrollTo` and `scrollBy` methods are restored once all of them have disconnected.
