import json,sys,re
d=json.load(open(sys.argv[1]))
S=d['components']['schemas']
def ts(s,ind=''):
    if '$ref' in s: return s['$ref'].split('/')[-1]
    if 'allOf' in s: return ' & '.join(ts(x,ind) for x in s['allOf'])
    if 'oneOf' in s or 'anyOf' in s: return ' | '.join(ts(x,ind) for x in s.get('oneOf',s.get('anyOf')))
    t=s.get('type')
    nullable = False
    if isinstance(t,list):
        nullable='null' in t; t=[x for x in t if x!='null']; t=t[0] if t else None
    if s.get('nullable'): nullable=True
    if t=='null': return 'null'
    if 'enum' in s: r=' | '.join(json.dumps(e) for e in s['enum'] if e is not None)
    elif t=='string': r='string'
    elif t in('integer','number'): r='number'
    elif t=='boolean': r='boolean'
    elif t=='array': 
        it=ts(s.get('items',{}),ind); r=f'Array<{it}>'
    elif t=='object' or 'properties' in s:
        props=s.get('properties',{})
        if not props:
            ap=s.get('additionalProperties')
            r='Record<string, unknown>' if not isinstance(ap,dict) else f'Record<string, {ts(ap,ind)}>'
        else:
            req=set(s.get('required',[]))
            lines=['{']
            for k,v in props.items():
                desc=v.get('description')
                if desc: lines.append(f'{ind}  /** {desc} */')
                key=k if re.match(r'^[A-Za-z_$][\w$]*$',k) else json.dumps(k)
                lines.append(f"{ind}  {key}{'' if k in req else '?'}: {ts(v,ind+'  ')};")
            lines.append(ind+'}')
            r='\n'.join(lines)
    else: r='unknown'
    return f'{r} | null' if nullable else r
out=['/* 자동 생성: 03_openapi.json components.schemas → TypeScript. 직접 고치지 말고 tools/gen_types.py로 다시 만드세요. */','']
for name,s in S.items():
    if name.startswith('Operation'): continue
    if s.get('description'): out.append(f"/** {s['description']} */")
    body=ts(s)
    if body.startswith('{'): out.append(f'export interface {name} {body}')
    else: out.append(f'export type {name} = {body};')
    out.append('')
print('\n'.join(out))
