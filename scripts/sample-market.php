<?php
// Local preview only. Never copied into the hosted web export.
declare(strict_types=1);
if(PHP_SAPI!=='cli')exit;
$file=sys_get_temp_dir().'/swaan-local-php-preview/swaan.sqlite';
if(!is_file($file))throw new RuntimeException('Local preview database missing');
$db=new PDO('sqlite:'.$file);
$db->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);
function run(string $sql,...$args): PDOStatement{
    global $db;
    $q=$db->prepare($sql);
    $q->execute($args);
    return $q;
}
$tester=run('SELECT id FROM accounts WHERE email=?','local24@example.test')->fetchColumn();
if(!$tester)throw new RuntimeException('Local fixture account missing');
$companies=[
 ['Ledgerleaf Studio','Digital design','18','We design mobile tools for small businesses and retail teams.',[20,68,116],'LS'],
 ['Daily Crumb','Food and beverage','32','Our neighbourhood bakeries make fresh bread and serve breakfast every day.',[151,61,28],'DC'],
 ['Parcel Loop','Logistics','85','We operate local delivery routes and collection points across Hyderabad.',[19,91,76],'PL'],
 ['Lumen Works','Electrical services','24','Our technicians maintain lighting and power systems for offices and shops.',[103,55,129],'LW']
];
$roles=[
 [2,'Warehouse assistant','factory','Tifra',22.0492,82.128,'₹16,000–22,000/month','Full-time · 8 am–5 pm','0–1 year','Scanning, Packing, Stock checks','Sort incoming parcels by route, scan shelf labels and prepare outbound crates. Training and work shoes provided. Report damaged items at the end of each shift.','Bilaspur'],
 [3,'Site electrician','electrician','Sarkanda',22.095,82.161,'₹20,000–27,000/month','Day shift','2 years','Wiring, Safety, Maintenance','Support commercial building maintenance. Inspect breakers, label circuits, work with a qualified supervisor and document repairs. An ITI qualification is required.','Bilaspur'],
 [1,'Café assistant','cook','Sadar Bazaar',22.081,82.152,'₹14,000–19,000/month','Morning shift','Entry level','Customer service, Food hygiene','Take breakfast orders, prepare drinks and maintain the pickup counter. Includes onboarding, meals and a weekly rest day.','Bilaspur'],
 [2,'Delivery driver','driver','Nehru Chowk',22.0797,82.14,'₹18,000–25,000/month','Day shift','1 year','Driving licence, Route planning','Collect and verify parcels at the depot, drive the assigned city route, and complete digital delivery records. Fuel allowance included.','Bilaspur'],
 [0,'UX researcher','it-jobs','MG Road',12.975,77.607,'₹45,000–65,000/month','Hybrid','2 years','Research, Interviews, Prototyping','Interview shop owners, design usability studies and present actionable findings to the product team. Include a recent study in your portfolio.','Bengaluru'],
 [2,'Route coordinator','delivery','Cubbon Park',12.9716,77.5946,'₹25,000–32,000/month','Day shift','1 year','Dispatch, Excel, Communication','Plan delivery routes, support couriers and track exceptions in a dashboard. Coordinate customer calls when routes change.','Bengaluru'],
 [3,'Electrician','electrician','Koti',17.3859,78.4888,'₹24,000–32,000/month','Full-time · Day shift','2+ years','ITI Electrical, Fault finding, Safety procedures','Inspect distribution boards and identify faults in lighting circuits. Work alongside a supervisor, isolate supplies before maintenance and record repairs in the service log. An ITI certificate and experience maintaining commercial premises are required. Tools and protective equipment provided.'],
 [2,'Delivery associate','delivery','Nampally',17.3925,78.4702,'₹21,000–28,000/month','Full-time · 9 am–6 pm','Entry level','Route planning, Customer service, Valid licence','Collect sorted packages at the Nampally hub and deliver them to customers in a defined neighbourhood. Confirm each delivery in the mobile app and return undelivered parcels at the end of the shift. Bring a valid two-wheeler licence. Fuel allowance and weekly rest day included.'],
 [1,'Breakfast cook','cook','Abids',17.3896,78.4774,'₹23,000–29,000/month','Morning · 6 am–2 pm','1–3 years','Food hygiene, Breakfast service, Stock rotation','Prepare breakfast plates and fresh sandwiches for a small café. Coordinate orders with the counter team, label prep batches and check refrigeration temperatures. Experience working a busy breakfast service is helpful. Includes a staff meal and one fixed day off each week.'],
 [0,'Frontend developer','it-jobs','Basheer Bagh',17.3997,78.4814,'₹55,000–75,000/month','Hybrid · Mon–Fri','2–4 years','React, TypeScript, Accessibility','Build accessible forms and reusable components for a retail dashboard. Work with a designer to test mobile layouts, review pull requests and maintain component tests. Bring an example of a web feature you shipped and be ready to explain your decisions. Three days a week in the studio.'],
 [0,'Mobile product designer','it-jobs','Himayatnagar',17.4002,78.4903,'₹45,000–60,000/month','Full-time · Mon–Fri','1–3 years','Figma, Interaction design, Prototyping','Design the onboarding and inventory flows for a mobile app used by shop owners. Interview customers, test prototypes and document empty, loading and error states. Collaborate with engineers during implementation. Please include a portfolio link in your profile summary and describe one usability issue you solved.']
];
$db->beginTransaction();
foreach($companies as $i=>[$name,$industry,$size,$about,$colour,$initials]){
    $id=substr(hash('sha256','swaan-local-sample-'.$i),0,32);
    $ids[$i]=$id;
    if(run('SELECT 1 FROM companies WHERE owner=?',$id)->fetchColumn())continue;
    run('INSERT INTO accounts(id,email,password_hash) VALUES(?,?,?)',$id,"sample$i@example.invalid",'!');
    run('INSERT INTO members VALUES(?,?)',$id,$name.' · Demo');
    $city='Hyderabad';
    $name.=' · Demo';
    $im=imagecreatetruecolor(64,64);
    imagefill($im,0,0,imagecolorallocate($im,...$colour));
    imagestring($im,5,23,24,$initials,0xffffff);
    ob_start();imagepng($im);$logo='data:image/png;base64,'.base64_encode(ob_get_clean());
    run('INSERT INTO companies VALUES(?,?,?)',$id,json_encode(compact('name','industry','size','about','city')),$logo);
}
foreach($roles as $role){
    [$i,$title,$category,$area,$lat,$lon,$salary,$schedule,$years,$skills,$description]=$role;
    $location=$role[11]??'Hyderabad';
    if(run('SELECT id FROM entries WHERE owner=? AND title=?',$ids[$i],$title)->fetchColumn())continue;
    run('INSERT INTO entries(owner,kind,title,detail,city) VALUES(?,?,?,?,?)',$ids[$i],'job',$title,"$area, $location · Sample vacancy\n\n$description",$location);
    $job=$db->lastInsertId();
    run('INSERT INTO job_info VALUES(?,?,?,?,?)',$job,$salary,$schedule,$years,$skills);
    run('INSERT INTO job_map VALUES(?,?,?,?)',$job,'explore-'.$category,$lat,$lon);
}
foreach(['Thanks for your interest in the mobile design role. Can you walk us through one project from your portfolio?','Hi! Are you available for a morning shift at our Abids café this week?'] as $i=>$body){
    if(!run('SELECT id FROM messages WHERE sender=? AND recipient=?',$ids[$i],$tester)->fetchColumn())
        run('INSERT INTO messages(sender,recipient,body) VALUES(?,?,?)',$ids[$i],$tester,$body);
}
$db->commit();
echo "Local samples ready.\n";
