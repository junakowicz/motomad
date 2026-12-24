import bpy, importlib
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
bpy.ops.wm.read_homefile(use_empty=True)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
d=TargetService.get_default_macro_info_dict(); print(d)
d.update(gender=1.0,age=0.5,muscle=0.68,weight=0.48,proportions=0.7,height=0.5)
h=HumanService.create_human(macro_detail_dict=d); r=HumanService.add_builtin_rig(h,'game_engine')
print(h.name,len(h.data.vertices),h.dimensions[:],[m.type for m in h.modifiers])
print([g.name for g in h.vertex_groups if not g.name.startswith('helper')][:200])
for b in r.data.bones: print(b.name,b.parent and b.parent.name,[round(v,3) for v in b.head_local],[round(v,3) for v in b.tail_local])
bpy.ops.wm.save_as_mainfile(filepath='work/a.blend')
