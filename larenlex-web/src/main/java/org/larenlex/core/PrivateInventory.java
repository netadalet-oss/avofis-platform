package org.larenlex.core;
import java.io.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;
import java.util.zip.*;

/** Private, pinned source inventory. No document bodies or external requests exposed. */
public final class PrivateInventory {
 public record Document(String path,String serviceId,String kind,String sha256,String status,int party) {}
 public record Reference(int id,String serviceId,int legacyParty,String kind,String original,String candidate,String flags,int party) {}
 private final List<Document> documents;
 private final List<Reference> references;
 private PrivateInventory(List<Document> d,List<Reference> r){documents=List.copyOf(d);references=List.copyOf(r);}
 public List<Document> documents(){return documents;}
 public List<Reference> references(){return references;}
 private static void require(boolean b,String m)throws IOException{if(!b)throw new IOException(m);}
 private static String hash(InputStream in)throws IOException{try(in){var d=MessageDigest.getInstance("SHA-256");byte[] b=new byte[65536];for(int n;(n=in.read(b))!=-1;)d.update(b,0,n);return HexFormat.of().formatHex(d.digest());}catch(NoSuchAlgorithmException e){throw new IOException(e);}}
 private static boolean hex(String s){return s!=null&&s.matches("[0-9a-f]{64}");}
 private static boolean safe(String s){return !s.isBlank()&&!s.startsWith("/")&&!s.contains("\\")&&!s.contains(":")&&Arrays.stream(s.split("/",-1)).noneMatch(p->p.isEmpty()||p.equals(".")||p.equals(".."));}
 public static PrivateInventory load(Path root,String pin,Map<String,String> cards)throws IOException{
  require(cards.size()==554&&hex(pin),"private inventory requires 554 card hashes and an explicit manifest pin");
  require(Files.isDirectory(root)&&!Files.isSymbolicLink(root),"invalid private inventory directory");
  var manifest=root.resolve("SHA256SUMS.txt");require(Files.isRegularFile(manifest,LinkOption.NOFOLLOW_LINKS)&&hash(Files.newInputStream(manifest)).equals(pin),"manifest pin mismatch");
  Set<String> names=Set.of("documents.tsv","references.tsv","documents.zip","historical-module-acceptance.csv","report.json");Set<String> seen=new HashSet<>();
  for(String row:Files.readAllLines(manifest,StandardCharsets.UTF_8)){var a=row.split("  ",-1);require(a.length==2&&hex(a[0])&&names.contains(a[1])&&seen.add(a[1]),"invalid manifest entry");var p=root.resolve(a[1]);require(Files.isRegularFile(p,LinkOption.NOFOLLOW_LINKS)&&hash(Files.newInputStream(p)).equals(a[0]),"file hash mismatch: "+a[1]);}
  require(seen.equals(names),"incomplete manifest");
  List<Document> docs=new ArrayList<>();List<Reference> refs=new ArrayList<>();Set<String> paths=new HashSet<>(),matchedCards=new HashSet<>(),zipPaths=new HashSet<>();Map<String,Integer> parties=new HashMap<>(),counts=new HashMap<>();
  try(ZipFile zip=new ZipFile(root.resolve("documents.zip").toFile())){
   var entries=zip.entries();while(entries.hasMoreElements()){var e=entries.nextElement();require(!e.isDirectory()&&safe(e.getName())&&zipPaths.add(e.getName()),"unsafe or duplicate ZIP entry");}
   for(String row:Files.readAllLines(root.resolve("documents.tsv"),StandardCharsets.UTF_8)){
    String[] a=row.split("\\t",-1);require(a.length==6&&safe(a[0])&&cards.containsKey(a[1])&&Set.of("card","form","annex").contains(a[2])&&hex(a[3])&&paths.add(a[0]),"invalid document row");
    int party=Integer.parseInt(a[5]);require(party>=1&&party<=25,"invalid party");require(parties.putIfAbsent(a[1],party)==null||parties.get(a[1])==party,"inconsistent party");
    if(a[4].equals("BYTE_HASH_MATCH")){String path="verified/"+a[0];var entry=zip.getEntry(path);require(entry!=null&&zipPaths.remove(path)&&hash(zip.getInputStream(entry)).equals(a[3]),"document digest mismatch");if(a[2].equals("card"))require(matchedCards.add(a[1])&&a[3].equals(cards.get(a[1])),"card digest mismatch");}
    else{require(a[4].equals("UNRESOLVED")&&a[2].equals("form")&&a[1].equals("P4/294")&&a[0].endsWith("AVOfis_P4_ID294_Rekenstaat_Chronologie_v33.xlsx")&&zip.getEntry("verified/"+a[0])==null&&zipPaths.remove("unresolved/"+a[0]+".embedded.txt"),"unexpected unresolved row");}
    counts.merge(a[2]+":"+a[4],1,Integer::sum);docs.add(new Document(a[0],a[1],a[2],a[3],a[4],party));
   }
  }
  require(zipPaths.isEmpty()&&matchedCards.equals(cards.keySet())&&counts.equals(Map.of("card:BYTE_HASH_MATCH",554,"form:BYTE_HASH_MATCH",1015,"form:UNRESOLVED",1,"annex:BYTE_HASH_MATCH",1101)),"document coverage mismatch");
  Set<Integer> ids=new HashSet<>();Map<String,Integer> kinds=new HashMap<>();
  for(String row:Files.readAllLines(root.resolve("references.tsv"),StandardCharsets.UTF_8)){
   String[] a=row.split("\\t",-1);require(a.length==10&&cards.containsKey(a[1])&&Set.of("official_urls","ecli_codes").contains(a[3])&&!a[4].isBlank()&&!a[5].isBlank()&&a[7].equals("UNVERIFIED")&&a[8].equals("BLOCKED"),"invalid reference");
   int id=Integer.parseInt(a[0]),legacy=Integer.parseInt(a[2]),party=Integer.parseInt(a[9]);require(id>0&&ids.add(id)&&legacy>=1&&legacy<=25&&Objects.equals(parties.get(a[1]),party),"reference identity or party mismatch");
   kinds.merge(a[3],1,Integer::sum);refs.add(new Reference(id,a[1],legacy,a[3],a[4],a[5],a[6],party));
  }
  require(kinds.equals(Map.of("official_urls",4530,"ecli_codes",520)),"reference coverage mismatch");
  return new PrivateInventory(docs,refs);
 }
}
