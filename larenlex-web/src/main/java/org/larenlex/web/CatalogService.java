package org.larenlex.web;
import java.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Autowired;
import org.larenlex.core.PrivateInventory;
import org.larenlex.core.FormDataControl;
import org.springframework.beans.factory.annotation.Value;

/** Read-only source metadata. Never invent missing attachment records. */
@Service
public class CatalogService {
 private final List<Map<String,String>> modules;
 private final List<Map<String,String>> cards;
 private final PrivateInventory inventory;
 private final FormDataControl formDataControl;
 public CatalogService(String root,V86ServiceCatalog source)throws IOException{this(root,source,"","");}
 @Autowired
 public CatalogService(@Value("${larenlex.catalog-dir:data}") String root,V86ServiceCatalog source,
  @Value("${larenlex.private-inventory-dir:}") String privateDir,@Value("${larenlex.private-inventory-sha256:}") String pin)throws IOException {
  List<Map<String,String>> rows=new ArrayList<>();
  Set<String> ids=new HashSet<>();
  for(String row:Files.readAllLines(Path.of(root,"modules.tsv"),StandardCharsets.UTF_8)){
   if(row.isBlank())continue;
   String[] x=row.split("\\t",3);
   if(x.length!=3||!x[0].matches("M(0[1-9]|1[0-9]|2[0-5])")||x[1].isBlank()||x[2].isBlank()||!ids.add(x[0]))
    throw new IOException("Invalid module inventory");
   rows.add(Map.of("id",x[0],"name",x[1],"description",x[2]));
  }
  if(rows.size()!=25)throw new IOException("25 unique modules required");
  modules=List.copyOf(rows);
  cards=source.all().stream().map(s->Map.of("id",s.id(),"title",s.title(),"category",s.group(),
    "sha256",s.sourceSha256(),"forms",String.valueOf(s.formCount()),"controls",String.valueOf(s.controlCount()))).toList();
  if(privateDir.isBlank()&&!pin.isBlank())throw new IOException("private inventory directory missing");
  if(!privateDir.isBlank()){var hashes=new HashMap<String,String>();source.all().forEach(s->hashes.put(s.id(),s.sourceSha256()));inventory=PrivateInventory.load(Path.of(privateDir),pin,hashes);}else inventory=null;
  formDataControl=inventory==null?null:new FormDataControl(Path.of(privateDir),inventory);
 }
 public Optional<FormDataControl> formDataControl(){return Optional.ofNullable(formDataControl);}
 public List<String[]> modules(){return modules.stream().map(m->new String[]{m.get("id"),m.get("name"),m.get("description")}).toList();}
 public boolean available(String group){return "modules".equals(group)||"cards".equals(group)||(inventory!=null&&Set.of("forms","controls","references").contains(Objects.toString(group,"")));}
 public List<Map<String,String>> all(String group){
  if(group==null)return List.of();
  return switch(group){case "modules"->modules;case "cards"->cards;
   case "forms","controls"->inventory==null?List.of():inventory.documents().stream().filter(d->d.kind().equals(group.equals("forms")?"form":"annex")).map(d->Map.of("id",d.serviceId(),"title",d.path(),"sha256",d.sha256(),"status",d.status(),"party",String.valueOf(d.party()))).toList();
   case "references"->inventory==null?List.of():inventory.references().stream().map(r->Map.of("id",r.serviceId(),"title",r.original(),"candidate",r.candidate(),"status","UNVERIFIED / BLOCKED","party",String.valueOf(r.party()),"kind",r.kind(),"flags",r.flags())).toList();
   default->List.of();};
 }
 public List<Map<String,String>> find(String group,String filter){
  var locale=Locale.forLanguageTag("tr");
  String q=Objects.toString(filter,"").strip().toLowerCase(locale);
  if(group==null)return List.of();
  return all(group).stream().filter(m->q.isEmpty()||m.values().stream().anyMatch(v->v.toLowerCase(locale).contains(q))).toList();
 }
}
