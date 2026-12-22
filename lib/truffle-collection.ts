// Fixed edition. Product IDs stay stable when a title or slug changes.
const plateIds = [
  "1c3da5a9-dff0-4650-87b6-17d4089f98cd",
  "5e2efaa1-2cb8-4e26-9929-ded8d034347c",
  "cf882596-193e-4609-b202-07334faecd5c",
  "f6ee8232-8437-4bc2-96fb-838712f27845",
  "750a8396-00e5-4fb5-ab14-e17ee5739c3f",
];

export function isTruffleCollectionPlate(id: string) {
  return plateIds.includes(id);
}

export function otherTrufflePlateIds(currentId: string) {
  return isTruffleCollectionPlate(currentId) ? plateIds.filter(id => id !== currentId) : [];
}
