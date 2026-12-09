package org.larenlex.core;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.util.*;
import java.util.regex.*;
import java.util.zip.*;

/** Source-bound internal draft preparation. No legal approval or submission. */
public final class FormDataControl {
 public record Slot(String id,String sourceText,int line,int start,int end) {}
 public record Template(PrivateInventory.Document source,String text,List<Slot> slots) {}
 public record Draft(String serviceId,String sourcePath,String sourceSha256,String text,int filled,int total,boolean legalApproved,boolean submitted) {}
 public record Control(PrivateInventory.Document source,String text,List<List<String>> rows) {}
 private static final Pattern SLOT=Pattern.compile("(?<![!\\w])\\[([^\\[\\]\\r\\n]{0,400})\\](?!\\(|\\[|:)");
 private final Path archive;
 private final Map<String,PrivateInventory.Document> docs;
 public FormDataControl(Path privateRoot,PrivateInventory inventory){archive=privateRoot.resolve("documents.zip");var map=new LinkedHashMap<String,PrivateInventory.Document>();for(var d:inventory.documents())map.put(d.path(),d);docs=Collections.unmodifiableMap(map);}
 public List<PrivateInventory.Document> documents(String service,String kind){return docs.values().stream().filter(d->d.serviceId().equals(service)&&d.kind().equals(kind)).toList();}
 private PrivateInventory.Document require(String service,String path,String kind)throws IOException{var d=docs.get(path);if(d==null||!d.serviceId().equals(service)||!d.kind().equals(kind)||!d.status().equals("BYTE_HASH_MATCH"))throw new IOException("Unavailable or mismatched private source");return d;}
 private String read(PrivateInventory.Document d)throws IOException{
  try(var z=new ZipFile(archive.toFile())){var e=z.getEntry("verified/"+d.path());if(e==null||e.isDirectory()||e.getSize()<0||e.getSize()>2_000_000)throw new IOException("Invalid source entry");byte[] b;try(var in=z.getInputStream(e)){b=in.readNBytes(2_000_001);}if(b.length>2_000_000)throw new IOException("Source too large");try{if(!HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(b)).equals(d.sha256()))throw new IOException("Source hash mismatch");}catch(NoSuchAlgorithmException ex){throw new IOException(ex);}return new String(b,StandardCharsets.UTF_8);}
 }
 public Template template(String service,String path)throws IOException{
  var d=require(service,path,"form");if(!path.endsWith(".md"))throw new IOException("Unsupported source format");String text=read(d);var slots=new ArrayList<Slot>();var m=SLOT.matcher(text);int line=1,last=0;while(m.find()){for(int i=last;i<m.start();i++)if(text.charAt(i)=='\n')line++;last=m.start();slots.add(new Slot("F"+(slots.size()+1),m.group(1),line,m.start(),m.end()));}return new Template(d,text,List.copyOf(slots));
 }
 public Draft draft(String service,String path,String expectedHash,Map<String,String> values)throws IOException{
  var t=template(service,path);if(!t.source().sha256().equals(expectedHash))throw new IOException("Stale source version");if(values==null||values.size()>t.slots().size())throw new IOException("Invalid fields");var ids=new HashSet<String>();for(var s:t.slots())ids.add(s.id());for(var v:values.entrySet())if(!ids.contains(v.getKey())||v.getValue()==null||v.getValue().length()>8000||v.getValue().indexOf('\0')>=0)throw new IOException("Invalid field value");
  var out=new StringBuilder();int last=0,filled=0;for(var s:t.slots()){out.append(t.text(),last,s.start());String value=values.get(s.id());if(value==null||value.isBlank())out.append(t.text(),s.start(),s.end());else{out.append(value);filled++;}last=s.end();}out.append(t.text(),last,t.text().length());return new Draft(service,path,expectedHash,out.toString(),filled,t.slots().size(),false,false);
 }
 public Control control(String service,String path)throws IOException{var d=require(service,path,"annex");String text=read(d);return new Control(d,text,path.endsWith(".csv")?csv(text):List.of());}
 /** Preserves quoted commas, newlines and escaped quotes; rejects uneven rows. */
 static List<List<String>> csv(String text)throws IOException{
  if(text.startsWith("\ufeff"))text=text.substring(1);var rows=new ArrayList<List<String>>();var row=new ArrayList<String>();var field=new StringBuilder();boolean quoted=false,closed=false;
  for(int i=0;i<text.length();i++){char ch=text.charAt(i);if(quoted){if(ch=='"'){if(i+1<text.length()&&text.charAt(i+1)=='"'){field.append('"');i++;}else{quoted=false;closed=true;}}else field.append(ch);continue;}if(ch=='"'){if(field.length()!=0||closed)throw new IOException("Unexpected quote");quoted=true;continue;}if(ch==','||ch=='\r'||ch=='\n'){row.add(field.toString());field.setLength(0);closed=false;if(ch!=','){if(ch=='\r'&&i+1<text.length()&&text.charAt(i+1)=='\n')i++;rows.add(List.copyOf(row));row.clear();}continue;}if(closed)throw new IOException("Unexpected text after quote");field.append(ch);}
  if(quoted)throw new IOException("Unclosed CSV quote");if(field.length()>0||closed||!row.isEmpty()){row.add(field.toString());rows.add(List.copyOf(row));}if(rows.isEmpty()||rows.stream().anyMatch(r->r.size()!=rows.get(0).size()))throw new IOException("Inconsistent CSV columns");return List.copyOf(rows);
 }
}
