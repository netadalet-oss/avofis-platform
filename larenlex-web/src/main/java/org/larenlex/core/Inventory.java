package org.larenlex.core;
import java.io.*;
import java.nio.file.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
/** Strict metadata reader used by the existing local domain self-tests. */
public final class Inventory {
 private final List<Map<String,String>> cards;
 public Inventory(Path root)throws IOException{
  var file=root.resolve("services-v86.tsv");var rows=new ArrayList<Map<String,String>>();var ids=new HashSet<String>();
  for(String row:Files.readAllLines(file,StandardCharsets.UTF_8)){
   if(row.isBlank())continue;String[] a=row.split("\\t",-1);
   if(a.length!=6||!a[0].matches("P[1-5]/[0-9]+")||!ids.add(a[0])||a[1].isBlank()||a[2].isBlank()||!a[5].matches("[0-9a-f]{64}"))throw new IOException("Invalid service metadata");
   if(Integer.parseInt(a[3])<0||Integer.parseInt(a[4])<0)throw new IOException("Invalid attachment count");
   rows.add(Map.of("id",a[0],"title",a[1],"category",a[2],"forms",a[3],"controls",a[4],"sha256",a[5]));
  }
  if(rows.size()!=554)throw new IOException("Expected 554 service records");cards=List.copyOf(rows);
 }
 public List<Map<String,String>> all(String kind){if(!"cards".equals(kind))throw new IllegalArgumentException("Unsupported inventory group");return cards;}
}
