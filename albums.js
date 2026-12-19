/* =========================================================
   Album collection for the scroll-driven CD section.

   - Order here is the order the CDs appear while scrolling.
   - Images live in images/ and follow the AlbumName_CD.ext convention
     (albums with four or more words use an abbreviation, e.g. SIAY_CD).
   - To add an album: put its image in images/ and add an entry below.
     To remove or reorder, edit this list. Nothing else needs changing.
   - Leave `artist` as "" to hide the artist line for that album.
   ========================================================= */
window.ALBUMS = [
  {
    image: "images/CAWM_CD.jpg",
    title: "Come Away With Me",
    artist: "Norah Jones",
  },
  {
    image: "images/HotelCalifornia_CD.jpg",
    title: "Hotel California",
    artist: "", // TODO: FILL IN ARTIST (not shown on the artwork or elsewhere on the site)
  },
  {
    image: "images/Parachutes_CD.jpeg",
    title: "Parachutes",
    artist: "Coldplay",
  },
  {
    image: "images/SIAY_CD.jpeg",
    title: "Say I Am You",
    artist: "The Weepies",
  },
  {
    image: "images/Sunrise_CD.jpeg",
    title: "Sunrise", // From the filename; the cover artwork itself reads "Feels Like Home"
    artist: "Norah Jones",
  },
];
