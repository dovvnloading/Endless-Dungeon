# Third-party notices

## Project content and scope

The original game code, sculpted voxel and architectural geometry, coordinated procedural material maps, interface SVG icons, and synthesized sound/music sketches are project content. The v0.2 pass adds no downloaded models, texture scans, recordings, or third-party asset packs. A repository-wide license for original project content has not been selected. This file does not grant or choose a license for the project itself.

Third-party components retain their own licenses. The dependency versions below were checked against the installed packages corresponding to the committed package manifest. The lockfile records the resolved dependency graph. Keep these notices with browser builds that redistribute the renderer and font assets, and review upstream notices whenever dependencies change.

This is the direct-dependency and bundled-runtime notice inventory. Build tools also have transitive dependencies with their own notices; consult their installed license files and the lockfile when redistributing tooling or expanding the bundle. Do not assume one package's license covers all of its dependencies.

## Runtime dependencies

| Component | Pinned version | License | Upstream |
| --- | --- | --- | --- |
| Three.js | 0.187.0 | MIT | [mrdoob/three.js](https://github.com/mrdoob/three.js) |
| Fontsource Cinzel | 5.3.1 | SIL Open Font License 1.1 | [Cinzel](https://github.com/NDISCOVER/Cinzel), [Fontsource files](https://github.com/fontsource/font-files) |
| Fontsource Manrope | 5.3.2 | SIL Open Font License 1.1 | [Manrope](https://github.com/googlefonts/manrope), [Fontsource files](https://github.com/fontsource/font-files) |

### Three.js

Source: the `LICENSE` shipped in `three@0.187.0`. Three.js supplies the renderer and imported addon utilities used by this project.

```text
The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

### Cinzel and Manrope

Cinzel notice from `@fontsource/cinzel@5.3.1`:

> Copyright 2020 The Cinzel Project Authors (https://github.com/NDISCOVER/Cinzel)

Manrope notice from `@fontsource/manrope@5.3.2`:

> Copyright 2019 The Manrope Project Authors (https://github.com/googlefonts/manrope)

Both font packages include the following SIL Open Font License. The font assets remain under that license independently of the game code. The first pass uses the packaged fonts without authoring a renamed derivative typeface.

```text
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

## Development dependencies

These packages support type checking, bundling, local development, and automated verification. They are not presented as original project code.

| Component | Pinned version | License | Upstream |
| --- | --- | --- | --- |
| Vite | 8.4.1 | MIT | [vitejs/vite](https://github.com/vitejs/vite) |
| TypeScript | 7.0.2 | Apache-2.0 | [microsoft/TypeScript](https://github.com/microsoft/TypeScript) |
| tsx | 4.23.15 | MIT | [privatenumber/tsx](https://github.com/privatenumber/tsx) |
| Playwright | 1.65.2 | Apache-2.0 | [microsoft/playwright](https://github.com/microsoft/playwright) |
| Node.js type definitions | 26.6.11 | MIT | [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/node) |
| Three.js type definitions | 0.187.0 | MIT | [DefinitelyTyped](https://github.com/DefinitelyTyped/DefinitelyTyped/tree/master/types/three) |

The complete licenses ship with the respective installed packages. Playwright's downloaded browser binaries and their operating-system dependencies carry separate third-party notices; they are test infrastructure and are not included in the game's static output.

## Asset provenance policy

New images, models, textures, fonts, music, sound effects, shaders, and code must have recorded provenance and a known right to use them. Preserve attribution and redistribution requirements with the source and any release artifact. Do not import assets extracted from other games. Concept art or promotional imagery must be identified as such and must never be substituted for runtime evidence.
