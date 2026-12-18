// Run from the repo root with FAL_KEY set. Uses one billed generation.
import {writeFile} from 'node:fs/promises'
if(!process.env.FAL_KEY)throw Error('Set FAL_KEY in your environment.')
const response=await fetch('https://fal.run/fal-ai/nano-banana-2',{
 method:'POST',headers:{Authorization:'Key '+process.env.FAL_KEY,'Content-Type':'application/json'},
 body:JSON.stringify({prompt:"Create a gorgeous full-bleed landscape 16:9 pixel art synthwave arcade game background, no UI no text. Hand-pixeled intricate 16-bit Japanese arcade aesthetic. A vast dark midnight indigo starfield with tiny sparkling stars and a few fine long diagonal meteor streaks in the top 60 percent. Horizon at 72 percent height. A luminous large horizontally striped peach to coral hot pink retro setting sun centered at x=40%, y=65%, between layered jagged violet mountain ranges, vivid neon fuchsia cloud filaments. Very detailed silhouetted cyberpunk city skyscrapers rising along LEFT and RIGHT edges with cyan and pink pixel lights and antennas. In the bottom quarter shimmering dark violet ocean water reflecting the sunset in broken magenta pink pixel art streaks. Rich saturated colors with deep blacks. No people, absolutely no writing, no borders, no logos.",aspect_ratio:'16:9',output_format:'png'})
})
if(!response.ok)throw Error('Generation failed: '+response.status)
const result=await response.json()
const image=await fetch(result.images[0].url)
if(!image.ok)throw Error('Download failed')
await writeFile(new URL('../art/horizon.png',import.meta.url),new Uint8Array(await image.arrayBuffer()))
