#!/usr/bin/env python3
"""Trace the genuine raster mark with VTracer, never hand-author logo paths.
Reproduce: python -m venv .venv && .venv/bin/pip install pillow==13.0.0 vtracer==0.6.15
          .venv/bin/python scripts/brand/vectorize-logo.py
Colour quantisation removes the raster glow and keeps five tonal wing layers.
The generated paths become an alpha mask tinted by the live theme in CSS.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image
import vtracer, xml.etree.ElementTree as ET, hashlib, json
ROOT=Path(__file__).resolve().parents[2]
source=ROOT/'src/assets/icons/versyflow_logo.png'
image=Image.open(source).convert('RGBA')
# Trace alpha-backed luminance rather than a screenshot's black backdrop.
pixels=[]
for r,g,b,a in image.getdata():
    if a<100 or max(r,g,b)<35: pixels.append((0,0,0));continue
    light=.2126*r+.7152*g+.0722*b
    tone=[60,105,150,200,250][min(4,int(light/51))]
    pixels.append((tone,tone,tone))
prepared=Image.new('RGB',image.size);prepared.putdata(pixels)
with TemporaryDirectory() as tmp:
    png=Path(tmp)/'quantized.png';svg=Path(tmp)/'traced.svg';prepared.save(png)
    vtracer.convert_image_to_svg_py(str(png),str(svg),colormode='color',hierarchical='stacked',mode='spline',filter_speckle=24,color_precision=6,layer_difference=20,corner_threshold=60,length_threshold=4,max_iterations=10,splice_threshold=45,path_precision=3)
    root=ET.parse(svg).getroot();removed=0
    for el in list(root):
        fill=el.get('fill','')
        if not fill.startswith('#'):continue
        value=int(fill[1:3],16)
        if value<20:root.remove(el);removed+=1;continue
        el.set('fill','#ffffff');el.set('fill-opacity',str(round(.32+.68*value/255,3)))
    root.set('viewBox',f'0 0 {image.width} {image.height}')
    root.attrib.pop('width',None);root.attrib.pop('height',None)
    ET.register_namespace('','http://www.w3.org/2000/svg')
    dest=ROOT/'src/assets/icons/versyflow-traced.svg'
    ET.ElementTree(root).write(dest,encoding='unicode',xml_declaration=False)
    metadata={'source':str(source.relative_to(ROOT)),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'tool':'vtracer 0.6.15','rasterPreprocessing':'Pillow 13.0.0, five luminance levels, alpha threshold 100','paths':len(list(root)),'removedBackgroundPaths':removed,'outputBytes':dest.stat().st_size}
    (ROOT/'scripts/brand/vectorization.json').write_text(json.dumps(metadata,indent=2)+'\n')
    print(metadata)
