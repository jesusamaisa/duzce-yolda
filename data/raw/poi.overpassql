[out:json][timeout:90][bbox:40.79,31.09,40.97,31.27];
(
nwr["amenity"~"^(hospital|clinic|doctors|university|college|school|pharmacy|police|townhall|library|bus_station|courthouse|post_office|marketplace|theatre|cinema|fire_station|place_of_worship|community_centre)$"]["name"];
nwr["shop"~"^(mall|department_store|supermarket)$"]["name"];
nwr["tourism"~"^(museum|attraction|hotel|viewpoint)$"]["name"];
nwr["historic"]["name"];
nwr["leisure"~"^(park|stadium|sports_centre)$"]["name"];
nwr["office"="government"]["name"];
nwr["building"="dormitory"]["name"];
node["place"]["name"];
way["highway"~"^(primary|secondary|tertiary|residential|unclassified|trunk|living_street|pedestrian)$"]["name"];
);
out tags center;
