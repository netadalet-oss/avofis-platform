package org.larenlex.core;
import java.io.*;
import java.sql.*;
import java.util.*;
import javax.sql.DataSource;

/** Staging-only PostgreSQL adapter. Database owner and runtime role must be separate. */
public final class JdbcDraftStore implements DraftWorkflow.Store {
 private final DataSource source;private final String database;
 public JdbcDraftStore(DataSource source,String database){this.source=Objects.requireNonNull(source);if(database==null||!database.matches("llx_draft_stage_[a-z0-9_]+"))throw new IllegalArgumentException("Explicit staging database required");this.database=database;}
 @FunctionalInterface interface Operation<T>{T run(Connection c)throws SQLException,IOException;}
 private <T>T tx(String owner,Operation<T> operation)throws IOException{
  DraftWorkflow.owner(owner);try(var c=source.getConnection()){c.setTransactionIsolation(Connection.TRANSACTION_READ_COMMITTED);c.setAutoCommit(false);try{
   try(var p=c.prepareStatement("SELECT current_database()");var rs=p.executeQuery()){if(!rs.next()||!database.equals(rs.getString(1)))throw new IOException("Wrong database");}
   try(var p=c.prepareStatement("SELECT set_config('larenlex.draft_owner', ?, true)")){p.setString(1,owner);p.execute();}
   try(var p=c.prepareStatement("SELECT NOT (r.rolsuper OR r.rolbypassrls OR pg_has_role(current_user, t.relowner, 'MEMBER')) AND t.relrowsecurity AND t.relforcerowsecurity AND NOT has_table_privilege(current_user,t.oid,'UPDATE,DELETE,TRUNCATE') FROM pg_roles r CROSS JOIN pg_class t JOIN pg_namespace n ON n.oid=t.relnamespace WHERE r.rolname=current_user AND n.nspname='llx_draft_stage' AND t.relname IN ('draft','revision')");var rs=p.executeQuery()){int checked=0;while(rs.next()){if(!rs.getBoolean(1))throw new IOException("Unsafe database runtime role");checked++;}if(checked!=2)throw new IOException("Staging schema unavailable");}
   T result=operation.run(c);c.commit();return result;
  }catch(SQLException|IOException|RuntimeException e){c.rollback();throw e;}}catch(SQLException e){throw new IOException("Draft database operation rejected",e);}
 }
 private DraftWorkflow.Revision row(ResultSet r,String owner)throws SQLException,IOException{byte[] bytes=r.getBytes("payload");if(!DraftCodec.digest(bytes).equals(r.getString("payload_sha256")))throw new IOException("Payload digest mismatch");var input=DraftCodec.decode(bytes);if(!owner.equals(r.getString("owner_subject"))||!input.service().equals(r.getString("service_id"))||!input.path().equals(r.getString("source_path"))||!input.sourceHash().equals(r.getString("source_sha256")))throw new IOException("Source binding mismatch");return new DraftWorkflow.Revision(r.getObject("id",UUID.class),r.getInt("version"),owner,input,r.getString("text_sha256"));}
 private static final String SELECT="SELECT d.id,d.owner_subject,d.service_id,d.source_path,d.source_sha256,r.version,r.payload,r.payload_sha256,r.text_sha256 FROM llx_draft_stage.draft d JOIN llx_draft_stage.revision r ON r.draft_id=d.id AND r.owner_subject=d.owner_subject WHERE d.owner_subject=?";
 public DraftWorkflow.Revision append(String owner,UUID id,int expected,DraftWorkflow.Input input,String hash)throws IOException{return tx(owner,c->{
  UUID key=id==null?UUID.randomUUID():id;
  if(id==null){DraftWorkflow.require(expected==0,"Invalid initial revision");try(var p=c.prepareStatement("INSERT INTO llx_draft_stage.draft(id,owner_subject,service_id,source_path,source_sha256) VALUES (?,?,?,?,?)")){p.setObject(1,key);p.setString(2,owner);p.setString(3,input.service());p.setString(4,input.path());p.setString(5,input.sourceHash());p.executeUpdate();}}
  // Transaction-scoped lock serializes revisions; no UPDATE privilege on immutable identity needed.
  try(var p=c.prepareStatement("SELECT pg_advisory_xact_lock(hashtextextended(?,0))")){p.setString(1,key.toString());p.execute();}
  try(var p=c.prepareStatement("SELECT service_id,source_path,source_sha256 FROM llx_draft_stage.draft WHERE id=? AND owner_subject=?")){p.setObject(1,key);p.setString(2,owner);try(var r=p.executeQuery()){DraftWorkflow.require(r.next()&&input.service().equals(r.getString(1))&&input.path().equals(r.getString(2))&&input.sourceHash().equals(r.getString(3)),"Draft unavailable or source changed");}}
  int actual;try(var p=c.prepareStatement("SELECT coalesce(max(version),0) FROM llx_draft_stage.revision WHERE draft_id=? AND owner_subject=?")){p.setObject(1,key);p.setString(2,owner);try(var r=p.executeQuery()){r.next();actual=r.getInt(1);}}
  DraftWorkflow.require(actual==expected&&actual<Integer.MAX_VALUE,"Revision conflict");int next=actual+1;
  try(var p=c.prepareStatement("INSERT INTO llx_draft_stage.revision(draft_id,owner_subject,version,payload,payload_sha256,text_sha256) VALUES (?,?,?,?,?,?)")){p.setObject(1,key);p.setString(2,owner);p.setInt(3,next);byte[] payload=DraftCodec.encode(input);p.setBytes(4,payload);p.setString(5,DraftCodec.digest(payload));p.setString(6,hash);p.executeUpdate();}return new DraftWorkflow.Revision(key,next,owner,input,hash);
 });}
 public DraftWorkflow.Revision read(String owner,UUID id,Integer version)throws IOException{return tx(owner,c->{try(var p=c.prepareStatement(SELECT+" AND d.id=?"+(version==null?" ORDER BY r.version DESC LIMIT 1":" AND r.version=?"))){p.setString(1,owner);p.setObject(2,id);if(version!=null)p.setInt(3,version);try(var r=p.executeQuery()){return r.next()?row(r,owner):null;}}});}
 public List<DraftWorkflow.Revision> latest(String owner)throws IOException{return tx(owner,c->{try(var p=c.prepareStatement(SELECT+" AND r.version=(SELECT max(x.version) FROM llx_draft_stage.revision x WHERE x.draft_id=d.id AND x.owner_subject=d.owner_subject) ORDER BY d.id LIMIT 200")){p.setString(1,owner);try(var r=p.executeQuery()){var rows=new ArrayList<DraftWorkflow.Revision>();while(r.next())rows.add(row(r,owner));return List.copyOf(rows);}}});}
}
