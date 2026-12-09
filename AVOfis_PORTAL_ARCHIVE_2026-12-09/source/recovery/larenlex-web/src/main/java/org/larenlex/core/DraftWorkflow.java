package org.larenlex.core;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;

/** Synthetic-only, source-pinned revision workflow. Persistence is supplied by a repository. */
public final class DraftWorkflow {
 public record Input(String service,String path,String sourceHash,Map<String,String> values,Map<String,Map<Integer,String>> controls) {}
 public record Revision(UUID id,int version,String owner,Input input,String textHash) {}
 public interface Store {
  Revision append(String owner,UUID id,int expected,Input input,String textHash)throws IOException;
  Revision read(String owner,UUID id,Integer version)throws IOException;
  List<Revision> latest(String owner)throws IOException;
 }
 public record Opened(Revision revision,FormDataControl.Draft draft) {}
 private final FormDataControl engine;private final Store store;
 public DraftWorkflow(FormDataControl engine,Store store){this.engine=Objects.requireNonNull(engine);this.store=Objects.requireNonNull(store);}
 static void require(boolean ok,String message)throws IOException{if(!ok)throw new IOException(message);}
 static String owner(String value)throws IOException{require(value!=null&&!value.isBlank()&&value.length()<=300,"Missing verified owner");return value;}
 private static boolean validText(String v){return v!=null&&v.length()<=8000&&v.codePoints().noneMatch(c->(c<32&&c!='\n'&&c!='\r'&&c!='\t')||(c>=0xd800&&c<=0xdfff));}
 private Input checked(Input input)throws IOException{
  require(input!=null&&input.service()!=null&&input.path()!=null&&input.sourceHash()!=null&&input.values()!=null&&input.controls()!=null,"Invalid input");
  var values=new TreeMap<String,String>();for(var e:input.values().entrySet()){require(e.getKey()!=null&&validText(e.getValue()),"Invalid field");values.put(e.getKey(),e.getValue());}
  var controls=new TreeMap<String,Map<Integer,String>>();for(var e:input.controls().entrySet()){
   require(e.getKey()!=null&&e.getKey().endsWith(".csv")&&e.getValue()!=null,"Invalid control");var c=engine.control(input.service(),e.getKey());var states=new TreeMap<Integer,String>();
   for(var row:e.getValue().entrySet()){require(row.getKey()!=null&&row.getKey()>0&&row.getKey()<c.rows().size()&&row.getValue()!=null&&Set.of("OPEN","OBSERVED","NEEDS_REVIEW").contains(row.getValue()),"Invalid control row/state");states.put(row.getKey(),row.getValue());}controls.put(e.getKey(),Collections.unmodifiableMap(states));
  }
  return new Input(input.service(),input.path(),input.sourceHash(),Collections.unmodifiableMap(values),Collections.unmodifiableMap(controls));
 }
 static String hash(String text)throws IOException{try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8)));}catch(NoSuchAlgorithmException e){throw new IOException(e);}}
 public Opened save(String owner,UUID id,int expected,Input input)throws IOException{
  owner(owner);require(expected>=0&&(id!=null||expected==0),"Invalid revision");Input checked=checked(input);var draft=engine.draft(checked.service(),checked.path(),checked.sourceHash(),checked.values());require(draft.text().getBytes(StandardCharsets.UTF_8).length<=4_000_000,"Draft too large");
  require(DraftCodec.encode(checked).length<=4_000_000,"Payload too large");return new Opened(store.append(owner,id,expected,checked,hash(draft.text())),draft);
 }
 public Opened open(String owner,UUID id,Integer version)throws IOException{
  owner(owner);require(id!=null&&(version==null||version>0),"Invalid revision");var r=store.read(owner,id,version);require(r!=null&&owner.equals(r.owner())&&id.equals(r.id())&&(version==null||version==r.version()),"Draft unavailable");var input=checked(r.input());var draft=engine.draft(input.service(),input.path(),input.sourceHash(),input.values());require(hash(draft.text()).equals(r.textHash()),"Revision digest mismatch");return new Opened(r,draft);
 }
 public List<Revision> latest(String owner)throws IOException{owner(owner);var rows=store.latest(owner);for(var r:rows)require(owner.equals(r.owner()),"Owner mismatch");return List.copyOf(rows);}
}
