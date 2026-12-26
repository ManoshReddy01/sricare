package com.sricare.backend.service;

import com.sricare.backend.dto.CampForwardRequest;
import com.sricare.backend.model.DonationCamp;
import com.sricare.backend.repository.DonationCampRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class DonationCampService {

    @Autowired
    private DonationCampRepository campRepository;

    @Transactional
    public DonationCamp createCamp(DonationCamp camp) {
        camp.setCreatedAt(LocalDateTime.now());
        camp.setStatus("PENDING");
        camp.setIsActive(true);
        return campRepository.save(camp);
    }

    @Transactional
    public DonationCamp approveCamp(Long campId, Long adminId) {
        return campRepository.findById(campId).map(camp -> {
            camp.setStatus("APPROVED");
            camp.setApprovedBy(adminId);
            return campRepository.save(camp);
        }).orElse(null);
    }

    @Transactional
    public DonationCamp rejectCamp(Long campId) {
        return campRepository.findById(campId).map(camp -> {
            camp.setStatus("REJECTED");
            return campRepository.save(camp);
        }).orElse(null);
    }

    @Transactional
    public DonationCamp forwardCamp(CampForwardRequest req) {
        if (req.getCampId() != null) {
            return campRepository.findById(req.getCampId()).map(camp -> {
                DonationCamp forwarded = new DonationCamp();
                forwarded.setTitle(camp.getTitle());
                forwarded.setDescription(camp.getDescription());
                forwarded.setDate(camp.getDate());
                forwarded.setTime(camp.getTime());
                forwarded.setVenue(camp.getVenue());
                forwarded.setCity(camp.getCity());
                forwarded.setAddress(camp.getAddress());
                forwarded.setLatitude(camp.getLatitude());
                forwarded.setLongitude(camp.getLongitude());
                forwarded.setPhone(camp.getPhone());
                forwarded.setContactPerson(camp.getContactPerson());
                forwarded.setBloodGroupsNeeded(camp.getBloodGroupsNeeded());
                forwarded.setPostedBy(req.getPostedBy());
                forwarded.setPostedByRole("FORWARDED");
                return createCamp(forwarded);
            }).orElse(null);
        }
        return null;
    }

    public List<DonationCamp> getApprovedCamps() {
        return campRepository.findByStatusAndIsActiveTrueOrderByCampIdDesc("APPROVED");
    }

    public List<DonationCamp> getCampsForAdmin() {
        return campRepository.findByStatusOrderByCampIdDesc("PENDING");
    }

    public List<DonationCamp> getCampsByPostedBy(Long postedBy) {
        return campRepository.findByPostedBy(postedBy);
    }

    public List<DonationCamp> getAllCamps() {
        return campRepository.findAll();
    }
}
