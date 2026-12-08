package org.larenlex.web;
import java.util.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;

/** Read-only source metadata. Never invent missing attachment records. */
@Service
public class CatalogService {
 private final List<Map<String,String>> modules;
 private final List<Map<String,String>> cards;
 public CatalogService(@Value("${larenlex.catalog-dir:data}") String root, V86ServiceCatalog source) throws IOException {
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
 }
 public List<String[]> modules(){return modules.stream().map(m->new String[]{m.get("id"),m.get("name"),m.get("description")}).toList();}
 public boolean available(String group){return "modules".equals(group)||"cards".equals(group);}
 public List<Map<String,String>> all(String group){
  return switch(group){case "modules"->modules;case "cards"->cards;default->List.of();};
 }
 public List<Map<String,String>> find(String group,String filter){
  var locale=Locale.forLanguageTag("tr");
  String q=Objects.toString(filter,"").strip().toLowerCase(locale);
  if(group==null)return List.of();
  return all(group).stream().filter(m->q.isEmpty()||m.values().stream().anyMatch(v->v.toLowerCase(locale).contains(q))).toList();
 }
}
