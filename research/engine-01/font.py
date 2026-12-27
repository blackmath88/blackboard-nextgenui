from fontTools.ttLib import TTFont
font=TTFont('node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2')
font.flavor=None
font.save('inter.ttf')
