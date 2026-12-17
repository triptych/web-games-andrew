"""Print fal submit_jobs request items for the named images (or all) from prompts.json."""
import json, sys
d = json.load(open('prompts.json'))
names = sys.argv[1:] or list(d['images'])
out = []
for i, n in enumerate(names):
    im = d['images'][n]
    sysp = d['objectStyle'] if im.get('object') else d['textureStyle'] if im.get('texture') else d['style']
    out.append({"index": i, "endpoint_id": "fal-ai/nano-banana-2", "submission_key": f"lf177-{n}-v1",
                "input": {"prompt": im['prompt'], "system_prompt": sysp, "aspect_ratio": im['ar'], "resolution": im['res'], "output_format": "png", "num_images": 1}})
print(json.dumps(out))
