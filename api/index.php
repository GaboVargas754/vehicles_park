<?php
declare(strict_types=1);

require __DIR__ . '/bootstrap.php';

try {
    $uri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $scriptBase = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/api/index.php')), '/');
    if ($scriptBase && str_starts_with($uri, $scriptBase)) $uri = substr($uri, strlen($scriptBase));
    $segments = array_values(array_filter(explode('/', trim($uri, '/')), 'strlen'));
    if (($segments[0] ?? '') === 'index.php') array_shift($segments);
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($method === 'GET' && ($segments[0] ?? '') === 'health') {
        db()->query('SELECT 1');
        respond(['status' => 'ok', 'time' => date(DATE_ATOM)]);
    }

    if (($segments[0] ?? '') === 'auth' && ($segments[1] ?? '') === 'login' && $method === 'POST') {
        $payload = input();
        $email = strtolower(trim((string) ($payload['email'] ?? '')));
        $password = (string) ($payload['password'] ?? '');
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') api_error('Escribe un correo y contraseña válidos.', 422, 'validation_failed');
        $limit = db()->prepare('SELECT COUNT(*) FROM login_attempts WHERE email = ? AND ip_address = ? AND successful = 0 AND attempted_at >= DATE_SUB(NOW(), INTERVAL 15 MINUTE)');
        $limit->execute([$email, client_ip()]);
        if ((int) $limit->fetchColumn() >= 5) api_error('Demasiados intentos. Espera 15 minutos antes de volver a intentar.', 429, 'rate_limited');
        $statement = db()->prepare('SELECT * FROM users WHERE email = ? AND active = 1 AND deleted_at IS NULL LIMIT 1');
        $statement->execute([$email]);
        $row = $statement->fetch();
        $valid = $row && password_verify($password, $row['password_hash']);
        db()->prepare('INSERT INTO login_attempts (email,ip_address,successful) VALUES (?,?,?)')->execute([$email, client_ip(), $valid ? 1 : 0]);
        if (!$valid) api_error('Correo o contraseña incorrectos.', 401, 'invalid_credentials');
        if (password_needs_rehash($row['password_hash'], PASSWORD_ARGON2ID)) db()->prepare('UPDATE users SET password_hash = ? WHERE id = ?')->execute([password_hash($password, PASSWORD_ARGON2ID), $row['id']]);
        session_regenerate_id(true);
        $_SESSION['user_id'] = (int) $row['id'];
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
        db()->prepare('UPDATE users SET last_login_at = NOW() WHERE id = ?')->execute([$row['id']]);
        $user = safe_user($row);
        audit($user, 'login', 'session', null, 'Inicio de sesión');
        respond(['user' => $user, 'csrf' => csrf_token()]);
    }

    if (($segments[0] ?? '') === 'auth' && ($segments[1] ?? '') === 'logout' && $method === 'POST') {
        require_user(); require_csrf(); session_unset(); session_destroy(); respond(null, 204);
    }

    $user = require_user();

    if ($method === 'GET' && ($segments[0] ?? '') === 'bootstrap') {
        $data = [];
        foreach (array_keys(resources()) as $resource) $data[$resource] = has_permission($user, resource_permission_base($resource).'.view') ? all_records($resource) : [];
        $data['audit'] = [];
        if (has_permission($user, 'audit.view')) {
            $rows = db()->query('SELECT * FROM audit_log WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 1000')->fetchAll();
            $data['audit'] = array_map(fn($row) => normalize_row('audit', $row), $rows);
        }
        respond(['user' => $user, 'csrf' => csrf_token(), 'data' => $data]);
    }

    if ($method === 'GET' && ($segments[0] ?? '') === 'permissions') {
        require_permission($user, 'users.manage');
        respond(['data'=>permission_catalog_payload()]);
    }

    if (($segments[0] ?? '') === 'users') {
        require_permission($user, 'users.manage');
        if ($method === 'GET') {
            $rows = db()->query('SELECT id,name,email,role,active FROM users WHERE deleted_at IS NULL ORDER BY name')->fetchAll();
            respond(['data' => array_map('safe_user', $rows)]);
        }
        require_csrf();
        $payload = input();
        if ($method === 'POST') {
            $name=trim((string)($payload['name']??''));$email=strtolower(trim((string)($payload['email']??'')));$password=(string)($payload['password']??'');$role=(string)($payload['role']??'viewer');
            if($name===''||!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($password)<12||!in_array($role,['admin','capture','viewer'],true))api_error('Revisa nombre, correo, rol y contraseña de al menos 12 caracteres.',422,'validation_failed');
            $pdo=db();$pdo->beginTransaction();
            try{$statement=$pdo->prepare('INSERT INTO users (name,email,password_hash,role,active) VALUES (?,?,?,?,?)');$statement->execute([$name,$email,password_hash($password,PASSWORD_ARGON2ID),$role,array_key_exists('active',$payload)?($payload['active']?1:0):1]);$id=(int)$pdo->lastInsertId();if(array_key_exists('permissions',$payload)){if(!is_array($payload['permissions']))api_error('La lista de permisos no es válida.',422,'validation_failed');replace_permission_overrides($id,$role,$payload['permissions']);}audit($user,'create','users',$id,'Creó un usuario con permisos individuales');$pdo->commit();}
            catch(PDOException $error){$pdo->rollBack();if($error->getCode()==='23000')api_error('Ya existe un usuario con ese correo.',422,'duplicate_email');throw $error;}
            $row=db()->query('SELECT id,name,email,role,active FROM users WHERE id='.$id)->fetch();respond(['data'=>safe_user($row)],201);
        }
        if ($method === 'PUT' && !empty($segments[1])) {
            $id=(int)$segments[1];$statement=db()->prepare('SELECT id,name,email,role,active FROM users WHERE id=? AND deleted_at IS NULL');$statement->execute([$id]);$before=$statement->fetch();if(!$before)api_error('Usuario no encontrado.',404,'not_found');
            $role=(string)($payload['role']??$before['role']);$active=array_key_exists('active',$payload)?(bool)$payload['active']:(bool)$before['active'];if(!in_array($role,['admin','capture','viewer'],true))api_error('El rol seleccionado no es válido.',422,'validation_failed');
            $selected=array_key_exists('permissions',$payload)?$payload['permissions']:null;if($selected!==null&&!is_array($selected))api_error('La lista de permisos no es válida.',422,'validation_failed');
            $proposedPermissions=$selected!==null?array_values(array_unique(array_map('strval',$selected))):($role!==$before['role']?role_default_permissions($role):effective_permissions($id,(string)$before['role']));
            $keepsManagement=$active&&in_array('users.manage',$proposedPermissions,true);$currentlyManages=in_array('users.manage',effective_permissions($id,(string)$before['role']),true);
            if($id===(int)$user['id']&&!$keepsManagement)api_error('No puedes desactivar tu cuenta ni retirar tu propio permiso para administrar usuarios.',422,'self_lockout');
            if($currentlyManages&&!$keepsManagement&&users_with_permission('users.manage')<=1)api_error('Debe permanecer al menos un usuario activo con permiso para administrar accesos.',422,'last_manager');
            $fields=[];$values=[];foreach(['name','email'] as $field)if(array_key_exists($field,$payload)){$value=trim((string)$payload[$field]);if($field==='email'){$value=strtolower($value);if(!filter_var($value,FILTER_VALIDATE_EMAIL))api_error('El correo no es válido.',422,'validation_failed');}if($value==='')api_error('Nombre y correo no pueden quedar vacíos.',422,'validation_failed');$fields[]=$field.'=?';$values[]=$value;}
            if($role!==$before['role']){$fields[]='role=?';$values[]=$role;}if(array_key_exists('active',$payload)){$fields[]='active=?';$values[]=$active?1:0;}if(array_key_exists('password',$payload)&&$payload['password']!==''){if(strlen((string)$payload['password'])<12)api_error('La contraseña debe tener al menos 12 caracteres.',422,'validation_failed');$fields[]='password_hash=?';$values[]=password_hash((string)$payload['password'],PASSWORD_ARGON2ID);}
            $pdo=db();$pdo->beginTransaction();try{if($fields){$values[]=$id;$pdo->prepare('UPDATE users SET '.implode(',',$fields).' WHERE id=?')->execute($values);}if($selected!==null)replace_permission_overrides($id,$role,$selected);elseif($role!==$before['role'])$pdo->prepare('DELETE FROM user_permission_overrides WHERE user_id=?')->execute([$id]);audit($user,'update','users',$id,'Actualizó rol y permisos individuales',$before,null);$pdo->commit();}catch(PDOException $error){$pdo->rollBack();if($error->getCode()==='23000')api_error('Ya existe un usuario con ese correo.',422,'duplicate_email');throw $error;}
            respond(['data'=>safe_user(db()->query('SELECT id,name,email,role,active FROM users WHERE id='.$id)->fetch())]);
        }
    }

    if ($method === 'GET' && ($segments[0] ?? '') === 'search') {
        $query = trim((string) ($_GET['q'] ?? ''));
        if (mb_strlen($query) < 2) respond(['vehicles' => [], 'operators' => []]);
        $like = '%' . $query . '%';
        $vehicleRows=[];$operatorRows=[];
        if(has_permission($user,'vehicles.view')){$vehicles=db()->prepare('SELECT * FROM vehicles WHERE deleted_at IS NULL AND (asset_code LIKE ? OR economic_number LIKE ? OR plates LIKE ? OR vin LIKE ?) LIMIT 30');$vehicles->execute([$like,$like,$like,$like]);$vehicleRows=array_map(fn($r)=>normalize_row('vehicles',$r),$vehicles->fetchAll());}
        if(has_permission($user,'operators.view')){$operators=db()->prepare('SELECT * FROM operators WHERE deleted_at IS NULL AND name LIKE ? LIMIT 30');$operators->execute([$like]);$operatorRows=array_map(fn($r)=>normalize_row('operators',$r),$operators->fetchAll());}
        respond(['vehicles'=>$vehicleRows,'operators'=>$operatorRows]);
    }

    if (($segments[0] ?? '') === 'imports' && ($segments[1] ?? '') === 'vehicle-park') {
        require_permission($user,'imports.legacy');
        if ($method === 'POST' || $method === 'PUT') require_csrf();
        $section=$segments[2]??'';$target=(int)($segments[3]??0);
        if ($method === 'POST' && $section === 'batches' && !$target) {
            $payload=input();$candidates=$payload['candidates']??[];
            if(!is_array($candidates)||!count($candidates)||count($candidates)>5000)api_error('El lote debe contener entre 1 y 5,000 candidatos.',422,'validation_failed');
            $snapshot=(string)($payload['snapshotDate']??'');if(!preg_match('/^\d{4}-\d{2}-\d{2}$/',$snapshot))api_error('Selecciona una fecha de corte válida.',422,'validation_failed');
            $pdo=db();$pdo->beginTransaction();
            try{$statement=$pdo->prepare("INSERT INTO import_batches (kind,file_name,snapshot_date,status,summary_json,created_by) VALUES ('vehicle_park',?,?,'draft',?,?)");$statement->execute([basename((string)($payload['fileName']??'libro.xlsx')),$snapshot,json_encode($payload['summary']??[],JSON_UNESCAPED_UNICODE),$user['id']]);$batchId=(int)$pdo->lastInsertId();
                $insert=$pdo->prepare('INSERT INTO import_rows (batch_id,candidate_key,kind,source_sheet,source_row,data_json,issues_json,status) VALUES (?,?,?,?,?,?,?,?)');
                foreach($candidates as $candidate){$issues=is_array($candidate['issues']??null)?$candidate['issues']:[];$hasError=count(array_filter($issues,fn($issue)=>($issue['severity']??'')==='error'))>0;$status=$hasError?'blocked':($issues?'warning':'ready');$insert->execute([$batchId,substr((string)($candidate['key']??''),0,190),substr((string)($candidate['kind']??''),0,60),substr((string)($candidate['sourceSheet']??''),0,120),max(0,(int)($candidate['sourceRow']??0)),json_encode($candidate['data']??[],JSON_UNESCAPED_UNICODE),json_encode($issues,JSON_UNESCAPED_UNICODE),$status]);}
                audit($user,'import','import_batches',$batchId,'Creó un borrador de migración');$pdo->commit();respond(['data'=>import_batch_payload($batchId)],201);
            }catch(Throwable $error){$pdo->rollBack();error_log('[MasterKPIs legacy preview] '.$error->getMessage());api_error('No se pudo crear el borrador de migración.',422,'import_failed');}
        }
        if ($method === 'GET' && $section === 'batches' && $target) respond(['data'=>import_batch_payload($target)]);
        if ($method === 'PUT' && $section === 'rows' && $target) {
            $payload=input();$row=db()->prepare('SELECT * FROM import_rows WHERE id=?');$row->execute([$target]);$current=$row->fetch();if(!$current)api_error('Candidato no encontrado.',404,'not_found');
            $batch=db()->prepare('SELECT status FROM import_batches WHERE id=?');$batch->execute([$current['batch_id']]);if($batch->fetchColumn()!=='draft')api_error('El lote ya no admite cambios.',422,'batch_locked');
            $status=(string)($payload['status']??$current['status']);if(!in_array($status,['ready','warning','blocked','accepted','discarded'],true))api_error('Estado de resolución inválido.',422,'validation_failed');
            $data=array_key_exists('data',$payload)?json_encode($payload['data'],JSON_UNESCAPED_UNICODE):$current['data_json'];$note=trim((string)($payload['resolutionNote']??''));
            if(in_array($status,['accepted','discarded'],true)&&$note==='')api_error('Escribe el motivo de la resolución.',422,'validation_failed');
            $statement=db()->prepare('UPDATE import_rows SET data_json=?,status=?,resolution_note=?,resolved_by=?,resolved_at=NOW() WHERE id=?');$statement->execute([$data,$status,$note,$user['id'],$target]);respond(['data'=>import_batch_payload((int)$current['batch_id'])]);
        }
        if ($method === 'POST' && $section === 'batches' && $target && ($segments[4]??'') === 'validate') {
            $validation=validate_vehicle_park_batch($target);respond(['data'=>$validation['batch'],'valid'=>$validation['valid']]);
        }
        if ($method === 'POST' && $section === 'batches' && $target && ($segments[4]??'') === 'resolve-warnings') {
            $note=trim((string)(input()['resolutionNote']??''));if($note==='')api_error('Escribe el criterio aplicado a la resolución masiva.',422,'validation_failed');
            $statement=db()->prepare("UPDATE import_rows SET status='accepted',resolution_note=?,resolved_by=?,resolved_at=NOW() WHERE batch_id=? AND status='warning'");$statement->execute([$note,$user['id'],$target]);respond(['data'=>import_batch_payload($target)]);
        }
        if ($method === 'POST' && $section === 'batches' && $target && ($segments[4]??'') === 'commit') {
            $result=commit_vehicle_park_batch($target,$user);respond(['data'=>$result],201);
        }
        api_error('Ruta del importador no encontrada.',404,'not_found');
    }

    if ($method === 'POST' && ($segments[0] ?? '') === 'imports' && !empty($segments[1])) {
        require_csrf(); require_permission($user,'imports.regular');
        $resource = $segments[1]; if (!isset(resources()[$resource]) || $resource === 'documents') api_error('Módulo de importación no válido.',404,'not_found');
        require_permission($user,resource_permission_base($resource).'.write');
        $rows = input()['rows'] ?? []; if (!is_array($rows) || count($rows) > 1000) api_error('La importación debe contener entre 1 y 1,000 filas.',422,'validation_failed');
        $pdo=db();$pdo->beginTransaction();$imported=0;
        try { foreach($rows as $payload){$payload=(array)$payload;if($resource==='vehicles')unset($payload['assetCode']);$clean=clean_payload($resource,$payload);if($resource==='fuel')prepare_fuel($clean);$columns=array_keys($clean);$statement=$pdo->prepare('INSERT INTO '.resources()[$resource]['table'].' (`'.implode('`,`',$columns).'`) VALUES ('.implode(',',array_fill(0,count($columns),'?')).')');$statement->execute(array_values($clean));$id=(int)$pdo->lastInsertId();if($resource==='vehicles')assign_asset_code($id);sync_expense($resource,$id);$imported++;}audit($user,'import',$resource,null,'Importó '.$imported.' registros');$pdo->commit();}
        catch(Throwable $error){$pdo->rollBack();error_log('[MasterKPIs import] '.$error->getMessage());$detail=config('app_env')==='development'?': '.$error->getMessage():'.';api_error('No se importó ninguna fila'.$detail,422,'import_failed');}
        respond(['imported'=>$imported],201);
    }

    if ($method === 'POST' && ($segments[0] ?? '') === 'vehicles' && isset($segments[1],$segments[2]) && $segments[2] === 'documents') {
        require_csrf(); require_permission($user,'documents.write');
        $vehicleId=(int)$segments[1]; if(!get_record('vehicles',$vehicleId))api_error('Vehículo no encontrado.',404,'not_found');
        if(empty($_FILES['file'])||$_FILES['file']['error']!==UPLOAD_ERR_OK)api_error('No se recibió un archivo válido.',422,'upload_failed');
        $file=$_FILES['file'];if($file['size']>10*1024*1024)api_error('El archivo excede 10 MB.',422,'file_too_large');
        $finfo=new finfo(FILEINFO_MIME_TYPE);$mime=$finfo->file($file['tmp_name']);$allowed=['application/pdf'=>'pdf','image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];if(!isset($allowed[$mime]))api_error('Sólo se permiten PDF, JPG, PNG o WebP.',422,'invalid_file_type');
        $storage=(string)config('storage_path');if(!is_dir($storage)&&!mkdir($storage,0750,true))api_error('No se pudo preparar el almacenamiento.',500,'storage_failed');
        $storageName=bin2hex(random_bytes(24)).'.'.$allowed[$mime];if(!move_uploaded_file($file['tmp_name'],$storage.'/'.$storageName))api_error('No se pudo guardar el archivo.',500,'storage_failed');
        $statement=db()->prepare("INSERT INTO vehicle_documents (vehicle_id,owner_type,owner_id,category,name,storage_name,mime,size,uploaded_by,source_type,access_status) VALUES (?,'vehicle',?,?,?,?,?,?,?,'internal','available')");$statement->execute([$vehicleId,$vehicleId,trim($_POST['category']??'Otro'),basename($file['name']),$storageName,$mime,$file['size'],$user['id']]);$id=(int)db()->lastInsertId();audit($user,'create','documents',$id,'Cargó un documento');respond(['data'=>normalize_row('documents',get_record('documents',$id))],201);
    }

    if ($method === 'POST' && ($segments[0] ?? '') === 'documents' && ($segments[1] ?? '') === 'upload') {
        require_csrf();require_permission($user,'documents.write');$ownerType=(string)($_POST['ownerType']??'vehicle');$ownerId=(int)($_POST['ownerId']??0);
        if(!in_array($ownerType,['vehicle','person'],true)||$ownerId<1)api_error('Selecciona el propietario del documento.',422,'validation_failed');
        if(empty($_FILES['file'])||$_FILES['file']['error']!==UPLOAD_ERR_OK)api_error('No se recibió un archivo válido.',422,'upload_failed');
        $file=$_FILES['file'];if($file['size']>10*1024*1024)api_error('El archivo excede 10 MB.',422,'file_too_large');
        $finfo=new finfo(FILEINFO_MIME_TYPE);$mime=$finfo->file($file['tmp_name']);$allowed=['application/pdf'=>'pdf','image/jpeg'=>'jpg','image/png'=>'png','image/webp'=>'webp'];if(!isset($allowed[$mime]))api_error('Sólo se permiten PDF, JPG, PNG o WebP.',422,'invalid_file_type');
        $storage=(string)config('storage_path');if(!is_dir($storage)&&!mkdir($storage,0750,true))api_error('No se pudo preparar el almacenamiento.',500,'storage_failed');$storageName=bin2hex(random_bytes(24)).'.'.$allowed[$mime];if(!move_uploaded_file($file['tmp_name'],$storage.'/'.$storageName))api_error('No se pudo guardar el archivo.',500,'storage_failed');
        $vehicleId=$ownerType==='vehicle'?$ownerId:null;$statement=db()->prepare("INSERT INTO vehicle_documents (vehicle_id,owner_type,owner_id,category,name,storage_name,mime,size,uploaded_by,source_type,access_status) VALUES (?,?,?,?,?,?,?,?,?,'internal','available')");$statement->execute([$vehicleId,$ownerType,$ownerId,trim($_POST['category']??'Otro'),basename($file['name']),$storageName,$mime,$file['size'],$user['id']]);$id=(int)db()->lastInsertId();audit($user,'create','documents',$id,'Cargó un documento');respond(['data'=>normalize_row('documents',get_record('documents',$id))],201);
    }

    if ($method === 'POST' && ($segments[0] ?? '') === 'documents' && ($segments[1] ?? '') === 'links') {
        require_csrf(); require_permission($user,'documents.write'); $payload=input();
        $ownerType=(string)($payload['ownerType']??'vehicle');$ownerId=(int)($payload['ownerId']??0);$url=trim((string)($payload['externalUrl']??''));
        if(!in_array($ownerType,['vehicle','person','assignment','insurance','compliance','maintenance'],true)||$ownerId<1||!filter_var($url,FILTER_VALIDATE_URL))api_error('Revisa el propietario y el enlace del documento.',422,'validation_failed');
        $vehicleId=$ownerType==='vehicle'?$ownerId:(isset($payload['vehicleId'])?(int)$payload['vehicleId']:null);
        $statement=db()->prepare("INSERT INTO vehicle_documents (vehicle_id,owner_type,owner_id,category,name,mime,size,uploaded_by,source_type,external_url,access_status,supersedes_id) VALUES (?,?,?,?,?,'',0,?,'external',?,'unchecked',?)");
        $statement->execute([$vehicleId,$ownerType,$ownerId,trim((string)($payload['category']??'Otro')),trim((string)($payload['name']??'Enlace externo')),$user['id'],$url,!empty($payload['supersedesId'])?(int)$payload['supersedesId']:null]);
        $id=(int)db()->lastInsertId();audit($user,'create','documents',$id,'Registró un enlace documental');respond(['data'=>normalize_row('documents',get_record('documents',$id))],201);
    }

    if ($method === 'GET' && ($segments[0] ?? '') === 'documents' && !empty($segments[1]) && ($segments[2] ?? '') === 'download') {
        require_permission($user,'documents.view');
        $row=get_record('documents',(int)$segments[1]);if(!$row)api_error('Documento no encontrado.',404,'not_found');$path=rtrim((string)config('storage_path'),'/').'/'.$row['storage_name'];if(!is_file($path))api_error('El archivo ya no está disponible.',404,'file_missing');
        header_remove('Content-Type');header('Content-Type: '.$row['mime']);header('Content-Length: '.$row['size']);header('Content-Disposition: attachment; filename="'.rawurlencode($row['name']).'"');header('Cache-Control: private, no-store');readfile($path);exit;
    }

    $resource = $segments[0] ?? '';
    $definition = resources()[$resource] ?? null;
    if (!$definition) api_error('Ruta no encontrada.', 404, 'not_found');
    $permissionBase=resource_permission_base($resource);

    if ($method === 'GET') {
        require_permission($user,$permissionBase.'.view');
        if (!empty($segments[1])) {
            $row=get_record($resource,(int)$segments[1]);if(!$row)api_error('Registro no encontrado.',404,'not_found');respond(['data'=>normalize_row($resource,$row)]);
        }
        $page=max(1,(int)($_GET['page']??1));$perPage=min(100,max(1,(int)($_GET['per_page']??25)));$offset=($page-1)*$perPage;$where=['deleted_at IS NULL'];$params=[];
        $q=trim((string)($_GET['q']??''));if($q!==''&&!empty($definition['search'])){$parts=[];foreach($definition['search'] as $column){$parts[]="`$column` LIKE ?";$params[]='%'.$q.'%';}$where[]='('.implode(' OR ',$parts).')';}
        $whereSql=implode(' AND ',$where);$count=db()->prepare('SELECT COUNT(*) FROM '.$definition['table'].' WHERE '.$whereSql);$count->execute($params);$total=(int)$count->fetchColumn();
        $statement=db()->prepare('SELECT * FROM '.$definition['table'].' WHERE '.$whereSql.' ORDER BY id DESC LIMIT '.$perPage.' OFFSET '.$offset);$statement->execute($params);$rows=array_map(fn($r)=>normalize_row($resource,$r),$statement->fetchAll());respond(['data'=>$rows,'meta'=>['page'=>$page,'perPage'=>$perPage,'total'=>$total,'totalPages'=>(int)ceil($total/$perPage)]]);
    }

    require_csrf();
    if ($method === 'POST' || $method === 'PUT') {
        require_permission($user,$permissionBase.'.write');
        $id=$method==='PUT'?(int)($segments[1]??0):null;$before=$id?get_record($resource,$id):null;if($method==='PUT'&&!$before)api_error('Registro no encontrado.',404,'not_found');
        if($resource==='expenses'&&$before&&$before['source_type']!=='manual')api_error('Este gasto se administra desde su carga de combustible o mantenimiento de origen.',422,'linked_expense');
        $payload=input();if($resource==='vehicles')unset($payload['assetCode']);$clean=clean_payload($resource,$payload,$method==='PUT');if($resource==='fuel')prepare_fuel($clean,$id);
        $pdo=db();$pdo->beginTransaction();
        try{if($method==='POST'){$columns=array_keys($clean);$statement=$pdo->prepare('INSERT INTO '.$definition['table'].' (`'.implode('`,`',$columns).'`) VALUES ('.implode(',',array_fill(0,count($columns),'?')).')');$statement->execute(array_values($clean));$id=(int)$pdo->lastInsertId();if($resource==='vehicles')assign_asset_code($id);}else{if(!$clean)api_error('No hay cambios para guardar.');$sets=array_map(fn($column)=>'`'.$column.'`=?',array_keys($clean));$values=array_values($clean);$values[]=$id;$pdo->prepare('UPDATE '.$definition['table'].' SET '.implode(',',$sets).' WHERE id=?')->execute($values);}sync_expense($resource,$id);if(in_array($resource,['fuel','maintenance'],true)&&isset($clean['vehicle_id']))update_vehicle_odometer((int)$clean['vehicle_id'],(int)($clean[$resource==='fuel'?'odometer':'mileage']??0));if($resource==='fuel')recalculate_vehicle_fuel((int)$clean['vehicle_id']);$after=get_record($resource,$id);audit($user,$method==='POST'?'create':'update',$resource,$id,$method==='POST'?'Creó el registro':'Actualizó el registro',$before,$after);$pdo->commit();respond(['data'=>normalize_row($resource,$after)],$method==='POST'?201:200);}catch(PDOException $error){$pdo->rollBack();$message=$error->getCode()==='23000'?'Ya existe un registro con uno de los identificadores únicos.':'No se pudo guardar el registro.';api_error($message,422,'database_constraint');}
    }

    if ($method === 'DELETE') {
        require_permission($user,$permissionBase.'.deactivate');$id=(int)($segments[1]??0);$before=get_record($resource,$id);if(!$before)api_error('Registro no encontrado.',404,'not_found');if($resource==='expenses'&&$before['source_type']!=='manual')api_error('Este gasto se administra desde su movimiento de origen.',422,'linked_expense');db()->beginTransaction();try{db()->prepare('UPDATE '.$definition['table'].' SET deleted_at=NOW() WHERE id=?')->execute([$id]);if(in_array($resource,['maintenance','fuel'],true))db()->prepare('UPDATE expenses SET deleted_at=NOW() WHERE source_type=? AND source_id=?')->execute([$resource,$id]);if($resource==='fuel')recalculate_vehicle_fuel((int)$before['vehicle_id']);audit($user,'deactivate',$resource,$id,'Dio de baja el registro',$before,null);db()->commit();respond(null,204);}catch(Throwable $error){db()->rollBack();throw $error;}
    }

    api_error('Método no permitido.',405,'method_not_allowed');
} catch (PDOException $error) {
    error_log('[MasterKPIs DB] ' . $error->getMessage());
    api_error('No fue posible conectar con la base de datos.', 503, 'database_unavailable');
} catch (Throwable $error) {
    error_log('[MasterKPIs] ' . $error->getMessage());
    api_error(config('app_env') === 'development' ? $error->getMessage() : 'Ocurrió un error interno.', 500, 'internal_error');
}
