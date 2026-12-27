import { MediaCover } from '@/components/media/MediaCover';
import { IGDB, TMDB } from './covers';

const ROWS = [
  [
    `${TMDB}/tbVITeytclB4JKx2LxxasrCCmZx.jpg`,
    `${IGDB}/co4jni.jpg`,
    `${TMDB}/87C0wecB8bHb1PsrKBI4kJiEkgV.jpg`,
    `${TMDB}/d1QKiYtceF3GDtxvTFXFAqwwah9.jpg`,
    `${IGDB}/co3p2d.jpg`,
    `${TMDB}/7pFsAaJmiOppVHcldBzg8JKBHwe.jpg`,
    `${TMDB}/gw8ZlIXEg6SIx3FgMEQqmBkPYKV.jpg`,
    `${IGDB}/coa93h.jpg`,
  ],
  [
    `${IGDB}/cobfzp.jpg`,
    `${TMDB}/t2yrLw977p0rjv1we35zN9KZJBA.jpg`,
    `${TMDB}/vFn0nLPcIggPH5LTWWaJ2hcsGlc.jpg`,
    `${IGDB}/co1r7f.jpg`,
    `${TMDB}/8rT9kG2EYkZpJmYCuTJNnPDEube.jpg`,
    `${TMDB}/3hDtRuwTfQQYRst3kjhvp4Cogjw.jpg`,
    `${IGDB}/co1sfj.jpg`,
    `${TMDB}/fnY0VRsb31A5RLVCBjuR6EFUlo2.jpg`,
  ],
  [
    `${TMDB}/xPby6SuDafflEL7EWVHTFmhJsDp.jpg`,
    `${TMDB}/gQydLmgBPe0it7kKAIkIUjU4vCc.jpg`,
    `${IGDB}/cob9kr.jpg`,
    `${TMDB}/hlLXt2tOPT6RRnjiUmoxyG1LTFi.jpg`,
    `${TMDB}/yIPBzo2xF6M8bkytzIikiz18XTg.jpg`,
    `${IGDB}/cob9dh.jpg`,
    `${TMDB}/tXQvtRWfkUUnWJAn2tN3jERIUG.jpg`,
    `${TMDB}/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg`,
  ],
];

/** Fondo de portadas. Las filas se cruzan al desplazar la página, no solas. */
export function CoverWall() {
  return (
    <div aria-hidden="true" className="kata-wall">
      {ROWS.map((covers) => (
        <div key={covers[0]} className="kata-wall-row">
          {covers.map((cover) => (
            <MediaCover key={cover} src={cover} alt="" width={200} height={300} sizes="200px" />
          ))}
        </div>
      ))}
    </div>
  );
}
